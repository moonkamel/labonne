import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { toStampDTO } from '../lib/stamps';
import { pick } from '../lib/random';
import { botBuyChance, counterPrice, marketPrice } from '../lib/pricing';
import { ensureBotListings, settleListing, simulateBotBuyers } from '../services/exchange';
import { isCopyEngaged, logActivity, normalizeDuplicates } from '../services/ownership';
import { requireAuth, type AuthedRequest } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

type ListingRow = Awaited<ReturnType<typeof prisma.listing.findMany>>[number];

async function serializeListings(listings: ListingRow[]) {
  const copies = new Map(
    (await prisma.userStamp.findMany({ where: { id: { in: listings.map((l) => l.userStampId) } }, include: { stamp: true } })).map((c) => [c.id, c]),
  );
  const sellers = new Map(
    (await prisma.user.findMany({ where: { id: { in: listings.map((l) => l.sellerId) } }, select: { id: true, username: true, isBot: true } })).map((u) => [u.id, u]),
  );
  return listings
    .filter((l) => copies.has(l.userStampId))
    .map((l) => {
      const stamp = copies.get(l.userStampId)!.stamp;
      return { id: l.id, price: l.price, marketPrice: marketPrice(stamp), createdAt: l.createdAt, seller: sellers.get(l.sellerId), stamp: toStampDTO(stamp) };
    });
}

/**
 * La Bourse : annonces des autres collectionneurs, mes annonces, et mes doublons
 * disponibles (avec prix de marché et prix de rachat du comptoir).
 */
router.get(
  '/bourse',
  ah(async (req: AuthedRequest, res) => {
    const userId = req.userId!;
    await simulateBotBuyers();
    await ensureBotListings(userId);
    const [others, mine, copies, wishes] = await Promise.all([
      prisma.listing.findMany({ where: { status: 'OPEN', sellerId: { not: userId } }, orderBy: { createdAt: 'desc' }, take: 40 }),
      prisma.listing.findMany({ where: { status: 'OPEN', sellerId: userId }, orderBy: { createdAt: 'desc' } }),
      prisma.userStamp.findMany({ where: { userId }, include: { stamp: true }, orderBy: { obtainedAt: 'asc' } }),
      prisma.wish.findMany({ where: { userId }, select: { stampId: true } }),
    ]);
    const owned = new Set(copies.map((c) => c.stampId));
    const wished = new Set(wishes.map((w) => w.stampId));
    const engaged = new Set(
      [
        ...(await prisma.tradeOffer.findMany({ where: { ownerId: userId, status: 'OPEN' }, select: { offeredUserStampId: true } })).map((o) => o.offeredUserStampId),
        ...mine.map((l) => l.userStampId),
      ],
    );
    const sellable = copies
      .filter((c) => c.isDuplicate && !engaged.has(c.id))
      .map((c) => ({ userStampId: c.id, stamp: toStampDTO(c.stamp), marketPrice: marketPrice(c.stamp), counterPrice: counterPrice(c.stamp) }));

    res.json({
      listings: (await serializeListings(others)).map((l) => ({ ...l, owned: owned.has(l.stamp.id), wished: wished.has(l.stamp.id) })),
      myListings: await serializeListings(mine),
      sellable,
    });
  }),
);

/** Acheter une annonce. */
router.post(
  '/bourse/listings/:id/buy',
  ah(async (req: AuthedRequest, res) => {
    const listing = await prisma.listing.findUnique({ where: { id: req.params.id } });
    if (!listing || listing.status !== 'OPEN') throw new HttpError(404, 'Annonce indisponible');
    if (listing.sellerId === req.userId) throw new HttpError(400, 'Vous ne pouvez pas acheter votre propre annonce');
    const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    if (me.coins < listing.price) throw new HttpError(400, 'Pas assez de pièces');
    const done = await prisma.$transaction((tx) => settleListing(tx, listing.id, me.id));
    if (!done) throw new HttpError(410, 'Annonce indisponible');
    res.json({ status: 'BOUGHT', stamp: toStampDTO(done.stamp), price: done.price, coins: me.coins - done.price });
  }),
);

const listSchema = z.object({ userStampId: z.string(), price: z.number().int().min(5).max(1_000_000) });

/** Mettre un doublon en vente à un prix choisi. Une bonne affaire part tout de suite chez un bot. */
router.post(
  '/bourse/listings',
  ah(async (req: AuthedRequest, res) => {
    const { userStampId, price } = listSchema.parse(req.body);
    const copy = await prisma.userStamp.findFirst({ where: { id: userStampId, userId: req.userId }, include: { stamp: true } });
    if (!copy) throw new HttpError(404, 'Exemplaire introuvable');
    if (!copy.isDuplicate) throw new HttpError(400, 'Seuls les doublons peuvent être vendus');
    if (await isCopyEngaged(prisma, copy.id)) throw new HttpError(400, 'Cet exemplaire est déjà proposé');
    const listing = await prisma.listing.create({ data: { sellerId: req.userId!, userStampId: copy.id, price } });

    if (botBuyChance(price, marketPrice(copy.stamp)) >= 1) {
      const bots = await prisma.user.findMany({ where: { isBot: true } });
      if (bots.length) {
        const bot = pick(bots);
        await prisma.$transaction((tx) => settleListing(tx, listing.id, bot.id));
        const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
        return res.json({ status: 'SOLD', buyer: bot.username, price, coins: me.coins });
      }
    }
    res.json({ status: 'OPEN', listingId: listing.id });
  }),
);

router.delete(
  '/bourse/listings/:id',
  ah(async (req: AuthedRequest, res) => {
    const listing = await prisma.listing.findFirst({ where: { id: req.params.id, sellerId: req.userId, status: 'OPEN' } });
    if (!listing) throw new HttpError(404, 'Annonce introuvable');
    await prisma.listing.update({ where: { id: listing.id }, data: { status: 'CANCELLED' } });
    res.json({ status: 'CANCELLED' });
  }),
);

/** Vente immédiate d'un doublon au comptoir (40 % du prix de marché). */
router.post(
  '/bourse/comptoir',
  ah(async (req: AuthedRequest, res) => {
    const { userStampId } = z.object({ userStampId: z.string() }).parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const copy = await tx.userStamp.findFirst({ where: { id: userStampId, userId: req.userId }, include: { stamp: true } });
      if (!copy) throw new HttpError(404, 'Exemplaire introuvable');
      if (!copy.isDuplicate) throw new HttpError(400, 'Seuls les doublons peuvent être vendus');
      if (await isCopyEngaged(tx, copy.id)) throw new HttpError(400, 'Retirez d’abord cet exemplaire de la vente ou de l’échange');
      const price = counterPrice(copy.stamp);
      await tx.userStamp.delete({ where: { id: copy.id } });
      await normalizeDuplicates(tx, req.userId!, copy.stampId);
      const user = await tx.user.update({ where: { id: req.userId }, data: { coins: { increment: price } } });
      await logActivity(tx, { userId: req.userId!, kind: 'COUNTER', stampId: copy.stampId, coins: price, counterparty: 'Comptoir' });
      return { price, coins: user.coins, stamp: copy.stamp };
    });
    res.json({ status: 'SOLD', price: result.price, coins: result.coins, stamp: toStampDTO(result.stamp) });
  }),
);

/** Journal des transactions du joueur. */
router.get(
  '/activity',
  ah(async (req: AuthedRequest, res) => {
    const rows = await prisma.activity.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'desc' }, take: 50 });
    const ids = [...new Set(rows.flatMap((r) => [r.stampId, r.otherStampId].filter(Boolean) as string[]))];
    const stamps = new Map((await prisma.stamp.findMany({ where: { id: { in: ids } } })).map((s) => [s.id, toStampDTO(s)]));
    res.json({
      activity: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        coins: r.coins,
        counterparty: r.counterparty,
        createdAt: r.createdAt,
        stamp: stamps.get(r.stampId) ?? null,
        otherStamp: r.otherStampId ? stamps.get(r.otherStampId) ?? null : null,
      })),
    });
  }),
);

export default router;
