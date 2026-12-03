import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const app = createApp();
let token = '';
const auth = () => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email: `joueur${Date.now()}@test.fr`, password: 'secret123', username: `joueur${Date.now()}` });
  expect(res.status).toBe(201);
  token = res.body.token;
});
afterAll(() => prisma.$disconnect());

describe('API Philadex', () => {
  it('offre 500 pièces et 3 boosters à l’inscription', async () => {
    const res = await request(app).get('/api/auth/me').set(auth());
    expect(res.body.user.coins).toBe(500);
    expect(res.body.user.freeBoosters).toBe(3);
  });

  it('refuse les routes protégées sans jeton', async () => {
    expect((await request(app).get('/api/collection')).status).toBe(401);
  });

  it('expose le catalogue avec fiche historique', async () => {
    const res = await request(app).get('/api/stamps?limit=200');
    expect(res.body.stamps.length).toBeGreaterThanOrEqual(60);
    const s = res.body.stamps[0];
    expect(s.history.length).toBeGreaterThan(100);
    expect(Array.isArray(s.themes)).toBe(true);
    const art = await request(app).get(s.imageUrl);
    expect(art.status).toBe(200);
    expect(art.headers['content-type']).toMatch(/^image\//);
  });

  it('pagine, filtre et recherche dans le catalogue', async () => {
    const p1 = (await request(app).get('/api/stamps?limit=10&page=1')).body;
    const p2 = (await request(app).get('/api/stamps?limit=10&page=2')).body;
    expect(p1.stamps).toHaveLength(10);
    expect(p1.total).toBeGreaterThanOrEqual(70);
    expect(p1.pages).toBe(Math.ceil(p1.total / 10));
    expect(p2.stamps[0].number).toBeGreaterThan(p1.stamps[9].number);
    const fr = (await request(app).get('/api/stamps?country=France&limit=200')).body;
    expect(fr.stamps.every((s: { country: string }) => s.country === 'France')).toBe(true);
    const q = (await request(app).get('/api/stamps?q=Penny')).body;
    expect(q.stamps.some((s: { name: string }) => /Penny/.test(s.name))).toBe(true);
    const rare = (await request(app).get('/api/stamps?sort=rarity&limit=3')).body;
    expect(rare.stamps[0].rarity).toBe('LEGENDARY');
    expect((await request(app).get('/api/stamps?owned=1')).status).toBe(401);
    const facets = (await request(app).get('/api/stamps/facets')).body;
    expect(facets.total).toBe(p1.total);
    expect(facets.countries.find((c: { name: string }) => c.name === 'France').count).toBe(fr.total);
    expect(facets.regions.length).toBeGreaterThan(1);
  });

  it('ouvre des boosters gratuits puis payants', async () => {
    const { body } = await request(app).get('/api/boosters');
    const monde = body.boosters.find((b: { slug: string }) => b.slug === 'monde');
    for (let i = 0; i < 3; i++) {
      const res = await request(app).post(`/api/boosters/${monde.id}/open`).set(auth()).send({ useFree: true });
      expect(res.status).toBe(200);
      expect(res.body.cards).toHaveLength(5);
      expect(res.body.freeBoosters).toBe(2 - i);
    }
    const noFree = await request(app).post(`/api/boosters/${monde.id}/open`).set(auth()).send({ useFree: true });
    expect(noFree.status).toBe(400);
    const paid = await request(app).post(`/api/boosters/${monde.id}/open`).set(auth()).send({});
    expect(paid.status).toBe(200);
    expect(paid.body.coins).toBe(500 - monde.priceCoins);
  });

  it('respecte le pool d’un booster thématique', async () => {
    const res = await request(app).post('/api/boosters/france-classiques/open').set(auth()).send({});
    expect(res.body.cards.every((c: { stamp: { country: string } }) => c.stamp.country === 'France')).toBe(true);
  });

  it('regroupe la collection et marque les doublons', async () => {
    const res = await request(app).get('/api/collection').set(auth());
    expect(res.body.totalCopies).toBe(25);
    for (const item of res.body.items) {
      expect(item.copies.filter((c: { isDuplicate: boolean }) => !c.isDuplicate)).toHaveLength(1);
      expect(item.duplicates).toBe(item.count - 1);
    }
    const mine = (await request(app).get('/api/stamps?owned=1&limit=200').set(auth())).body;
    expect(mine.total).toBe(res.body.distinct);
    const albums = await request(app).get('/api/albums').set(auth());
    expect(albums.body.albums).toHaveLength(6);
    const owned = albums.body.albums.reduce((n: number, a: { owned: number }) => n + a.owned, 0);
    expect(owned).toBe(res.body.distinct);
  });

  it('fait fonctionner le marché simulé', async () => {
    const market = await request(app).get('/api/market').set(auth());
    expect(market.body.offers.length).toBeGreaterThanOrEqual(6);

    // Accepter une offre de bot dont on possède le timbre demandé.
    const acceptable = market.body.offers.find((o: { canAccept: boolean }) => o.canAccept);
    if (acceptable) {
      const res = await request(app).post(`/api/market/offers/${acceptable.id}/accept`).set(auth());
      expect(res.status).toBe(200);
      expect(res.body.received.id).toBe(acceptable.offeredStamp.id);
    }

    // Proposer un doublon : un original ne peut pas être proposé.
    const col = await request(app).get('/api/collection').set(auth());
    const original = col.body.items[0].copies.find((c: { isDuplicate: boolean }) => !c.isDuplicate);
    const all = (await request(app).get('/api/stamps?limit=200')).body.stamps;
    const missing = all.find((s: { id: string }) => !col.body.items.some((i: { stamp: { id: string } }) => i.stamp.id === s.id));
    const refused = await request(app).post('/api/market/offers').set(auth()).send({ userStampId: original.id, wantedStampId: missing.id });
    expect(refused.status).toBe(400);

    const dupItem = col.body.items.find((i: { duplicates: number }) => i.duplicates > 0);
    if (dupItem) {
      const dup = dupItem.copies.find((c: { isDuplicate: boolean }) => c.isDuplicate);
      const res = await request(app).post('/api/market/offers').set(auth()).send({ userStampId: dup.id, wantedStampId: missing.id });
      expect(res.status).toBe(200);
      expect(['ACCEPTED', 'OPEN']).toContain(res.body.status);
    }
  });

  it('gère la liste de souhaits', async () => {
    const col = await request(app).get('/api/collection').set(auth());
    const all = (await request(app).get('/api/stamps?limit=200')).body.stamps;
    const missing = all.find((s: { id: string }) => !col.body.items.some((i: { stamp: { id: string } }) => i.stamp.id === s.id));
    expect((await request(app).put(`/api/wishlist/${missing.id}`).set(auth())).status).toBe(200);
    expect((await request(app).put(`/api/wishlist/${col.body.items[0].stamp.id}`).set(auth())).status).toBe(400);
    const list = await request(app).get('/api/wishlist').set(auth());
    expect(list.body.stampIds).toContain(missing.id);
    const col2 = await request(app).get('/api/collection').set(auth());
    expect(col2.body.wishlist).toContain(missing.id);
    expect(col2.body.coinValue).toBeGreaterThan(0);
    await request(app).delete(`/api/wishlist/${missing.id}`).set(auth());
    expect((await request(app).get('/api/wishlist').set(auth())).body.stampIds).not.toContain(missing.id);
  });

  it('fait vivre la Bourse : achat, mise en vente, comptoir, journal', async () => {
    const coins = async () => (await request(app).get('/api/auth/me').set(auth())).body.user.coins as number;
    await prisma.user.updateMany({ where: { isBot: false }, data: { coins: 5000 } });

    const bourse = await request(app).get('/api/bourse').set(auth());
    expect(bourse.status).toBe(200);
    expect(bourse.body.listings.length).toBeGreaterThanOrEqual(8);

    // Achat de l'annonce la moins chère.
    const cheapest = [...bourse.body.listings].sort((a: { price: number }, b: { price: number }) => a.price - b.price)[0];
    const before = await coins();
    const buy = await request(app).post(`/api/bourse/listings/${cheapest.id}/buy`).set(auth());
    expect(buy.status).toBe(200);
    expect(buy.body.stamp.id).toBe(cheapest.stamp.id);
    expect(await coins()).toBe(before - cheapest.price);
    expect((await request(app).post(`/api/bourse/listings/${cheapest.id}/buy`).set(auth())).status).toBe(404);

    // On ne vend pas un original.
    const col = await request(app).get('/api/collection').set(auth());
    const original = col.body.items[0].copies.find((c: { isDuplicate: boolean }) => !c.isDuplicate);
    expect((await request(app).post('/api/bourse/listings').set(auth()).send({ userStampId: original.id, price: 50 })).status).toBe(400);
    expect((await request(app).post('/api/bourse/comptoir').set(auth()).send({ userStampId: original.id })).status).toBe(400);

    // Deux doublons garantis (les tirages précédents sont aléatoires).
    const me = await prisma.user.findFirstOrThrow({ where: { isBot: false } });
    for (const item of col.body.items.slice(0, 2)) {
      await prisma.userStamp.create({ data: { userId: me.id, stampId: item.stamp.id, isDuplicate: true } });
    }
    const sellable = (await request(app).get('/api/bourse').set(auth())).body.sellable;
    expect(sellable.length).toBeGreaterThanOrEqual(2);

    // Annonce hors de prix : reste en vitrine, puis retirée.
    const [a, b] = sellable;
    const pricey = await request(app).post('/api/bourse/listings').set(auth()).send({ userStampId: a.userStampId, price: a.marketPrice * 3 });
    expect(pricey.body.status).toBe('OPEN');
    expect((await request(app).post('/api/bourse/comptoir').set(auth()).send({ userStampId: a.userStampId })).status).toBe(400);
    const mine = (await request(app).get('/api/bourse').set(auth())).body.myListings;
    expect(mine.map((l: { id: string }) => l.id)).toContain(pricey.body.listingId);
    expect((await request(app).delete(`/api/bourse/listings/${pricey.body.listingId}`).set(auth())).status).toBe(200);

    // Bonne affaire : un bot l'achète immédiatement.
    const c1 = await coins();
    const deal = await request(app).post('/api/bourse/listings').set(auth()).send({ userStampId: a.userStampId, price: Math.max(5, Math.floor(a.marketPrice * 0.8 / 5) * 5) });
    expect(deal.body.status).toBe('SOLD');
    expect(await coins()).toBe(c1 + deal.body.price);

    // Rachat au comptoir.
    const c2 = await coins();
    const counter = await request(app).post('/api/bourse/comptoir').set(auth()).send({ userStampId: b.userStampId });
    expect(counter.status).toBe(200);
    expect(counter.body.price).toBe(b.counterPrice);
    expect(await coins()).toBe(c2 + b.counterPrice);

    const activity = await request(app).get('/api/activity').set(auth());
    expect(activity.body.activity.map((x: { kind: string }) => x.kind)).toEqual(expect.arrayContaining(['BUY', 'SELL', 'COUNTER']));
  });
});
