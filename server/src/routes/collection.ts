import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { toStampDTO } from '../lib/stamps';
import { requireAuth, type AuthedRequest } from '../middleware/auth';
import { marketPrice } from '../lib/pricing';

const router = Router();
router.use(requireAuth);

/** Collection du joueur : un élément par timbre possédé, avec le nombre d'exemplaires. */
router.get(
  '/collection',
  ah(async (req: AuthedRequest, res) => {
    const copies = await prisma.userStamp.findMany({
      where: { userId: req.userId },
      include: { stamp: { include: { album: { select: { slug: true, name: true } } } } },
      orderBy: { obtainedAt: 'asc' },
    });
    const grouped = new Map<string, { stamp: ReturnType<typeof toStampDTO> & { album: { slug: string; name: string } }; copies: { id: string; isDuplicate: boolean; obtainedAt: Date }[] }>();
    for (const c of copies) {
      const g = grouped.get(c.stampId) ?? { stamp: { ...toStampDTO(c.stamp), album: c.stamp.album }, copies: [] };
      g.copies.push({ id: c.id, isDuplicate: c.isDuplicate, obtainedAt: c.obtainedAt });
      grouped.set(c.stampId, g);
    }
    const items = [...grouped.values()].map((g) => ({
      ...g,
      count: g.copies.length,
      duplicates: g.copies.filter((c) => c.isDuplicate).length,
      marketPrice: marketPrice(g.stamp),
    }));
    const wishes = await prisma.wish.findMany({ where: { userId: req.userId }, select: { stampId: true } });
    res.json({
      items,
      totalCopies: copies.length,
      distinct: items.length,
      duplicates: items.reduce((n, i) => n + i.duplicates, 0),
      /** Valeur de la collection : cote réelle cumulée (un exemplaire par timbre) et valeur en pièces de tous les exemplaires. */
      coteTotal: items.reduce((n, i) => n + i.stamp.coteEur, 0),
      coinValue: items.reduce((n, i) => n + i.marketPrice * i.count, 0),
      wishlist: wishes.map((w) => w.stampId),
    });
  }),
);

/**
 * Albums avec la progression du joueur. Pas de liste d'identifiants (certains albums
 * comptent des milliers de timbres) : le contenu se charge via /stamps?album=….
 */
router.get(
  '/albums',
  ah(async (req: AuthedRequest, res) => {
    const [albums, totals, owned, claims] = await Promise.all([
      prisma.album.findMany({ orderBy: { position: 'asc' } }),
      prisma.stamp.groupBy({ by: ['albumId'], _count: { _all: true } }),
      prisma.userStamp.findMany({
        where: { userId: req.userId },
        select: { stampId: true, stamp: { select: { albumId: true, imageUrl: true, rarity: true, name: true, coteEur: true, slug: true } } },
        distinct: ['stampId'],
      }),
      prisma.albumClaim.findMany({ where: { userId: req.userId } }),
    ]);
    const totalBy = new Map(totals.map((t) => [t.albumId, t._count._all]));
    const ownedBy = new Map<string, typeof owned>();
    for (const o of owned) ownedBy.set(o.stamp.albumId, [...(ownedBy.get(o.stamp.albumId) ?? []), o]);
    const claimed = new Set(claims.map((c) => c.albumId));
    res.json({
      albums: albums
        .filter((a) => totalBy.get(a.id))
        .map((a) => {
          const total = totalBy.get(a.id)!;
          const mine = ownedBy.get(a.id) ?? [];
          return {
            id: a.id,
            slug: a.slug,
            name: a.name,
            description: a.description,
            rewardCoins: a.rewardCoins,
            country: a.country,
            region: a.region,
            total,
            owned: mine.length,
            complete: mine.length === total,
            claimed: claimed.has(a.id),
            /** Jusqu'à 3 timbres possédés, les mieux cotés, pour la couverture. */
            preview: [...mine]
              .sort((x, y) => y.stamp.coteEur - x.stamp.coteEur)
              .slice(0, 3)
              .map((o) => ({ id: o.stampId, slug: o.stamp.slug, imageUrl: o.stamp.imageUrl, rarity: o.stamp.rarity, name: o.stamp.name })),
          };
        }),
    });
  }),
);

router.post(
  '/albums/:id/claim',
  ah(async (req: AuthedRequest, res) => {
    const album = await prisma.album.findFirst({ where: { OR: [{ id: req.params.id }, { slug: req.params.id }] } });
    if (!album) throw new HttpError(404, 'Album introuvable');
    const [total, owned] = await Promise.all([
      prisma.stamp.count({ where: { albumId: album.id } }),
      prisma.stamp.count({ where: { albumId: album.id, owners: { some: { userId: req.userId } } } }),
    ]);
    if (owned < total) throw new HttpError(400, 'Album incomplet');
    const user = await prisma.$transaction(async (tx) => {
      const already = await tx.albumClaim.findUnique({ where: { userId_albumId: { userId: req.userId!, albumId: album.id } } });
      if (already) throw new HttpError(400, 'Récompense déjà réclamée');
      await tx.albumClaim.create({ data: { userId: req.userId!, albumId: album.id } });
      return tx.user.update({ where: { id: req.userId }, data: { coins: { increment: album.rewardCoins } } });
    });
    res.json({ reward: album.rewardCoins, coins: user.coins });
  }),
);

/** Liste de souhaits : les bots de la Bourse et des échanges proposent en priorité ces timbres. */
router.get(
  '/wishlist',
  ah(async (req: AuthedRequest, res) => {
    const wishes = await prisma.wish.findMany({ where: { userId: req.userId }, select: { stampId: true } });
    res.json({ stampIds: wishes.map((w) => w.stampId) });
  }),
);

router.put(
  '/wishlist/:stampId',
  ah(async (req: AuthedRequest, res) => {
    const stamp = await prisma.stamp.findUnique({ where: { id: req.params.stampId } });
    if (!stamp) throw new HttpError(404, 'Timbre introuvable');
    if (await prisma.userStamp.findFirst({ where: { userId: req.userId, stampId: stamp.id } })) throw new HttpError(400, 'Vous possédez déjà ce timbre');
    await prisma.wish.upsert({ where: { userId_stampId: { userId: req.userId!, stampId: stamp.id } }, create: { userId: req.userId!, stampId: stamp.id }, update: {} });
    res.json({ wished: true });
  }),
);

router.delete(
  '/wishlist/:stampId',
  ah(async (req: AuthedRequest, res) => {
    await prisma.wish.deleteMany({ where: { userId: req.userId, stampId: req.params.stampId } });
    res.json({ wished: false });
  }),
);

export default router;
