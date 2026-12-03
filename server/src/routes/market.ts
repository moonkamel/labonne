import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { toStampDTO } from '../lib/stamps';
import { pick } from '../lib/random';
import { botAcceptsTrade, ensureBotOffers } from '../services/market';
import { isCopyEngaged, logActivity, normalizeDuplicates, pickCopyToGive, transferUserStamp } from '../services/ownership';
import { requireAuth, type AuthedRequest } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

async function serializeOffers(offers: Awaited<ReturnType<typeof prisma.tradeOffer.findMany>>) {
  const userStamps = await prisma.userStamp.findMany({ where: { id: { in: offers.map((o) => o.offeredUserStampId) } }, include: { stamp: true } });
  const usMap = new Map(userStamps.map((u) => [u.id, u]));
  const wanted = new Map((await prisma.stamp.findMany({ where: { id: { in: offers.map((o) => o.wantedStampId) } } })).map((s) => [s.id, s]));
  const owners = new Map((await prisma.user.findMany({ where: { id: { in: offers.map((o) => o.ownerId) } }, select: { id: true, username: true, isBot: true } })).map((u) => [u.id, u]));
  return offers
    .filter((o) => usMap.has(o.offeredUserStampId) && wanted.has(o.wantedStampId))
    .map((o) => ({
      id: o.id,
      status: o.status,
      createdAt: o.createdAt,
      owner: owners.get(o.ownerId),
      offeredStamp: toStampDTO(usMap.get(o.offeredUserStampId)!.stamp),
      wantedStamp: toStampDTO(wanted.get(o.wantedStampId)!),
    }));
}

router.get(
  '/market',
  ah(async (req: AuthedRequest, res) => {
    await ensureBotOffers(req.userId!);
    const [others, mine, myCopies, wishes] = await Promise.all([
      prisma.tradeOffer.findMany({ where: { status: 'OPEN', ownerId: { not: req.userId } }, orderBy: { createdAt: 'desc' }, take: 30 }),
      prisma.tradeOffer.findMany({ where: { ownerId: req.userId, status: 'OPEN' }, orderBy: { createdAt: 'desc' } }),
      prisma.userStamp.findMany({ where: { userId: req.userId }, select: { stampId: true } }),
      prisma.wish.findMany({ where: { userId: req.userId }, select: { stampId: true } }),
    ]);
    const owned = new Set(myCopies.map((c) => c.stampId));
    const wished = new Set(wishes.map((w) => w.stampId));
    const offers = (await serializeOffers(others)).map((o) => ({
      ...o,
      canAccept: owned.has(o.wantedStamp.id),
      wouldBeNew: !owned.has(o.offeredStamp.id),
      wished: wished.has(o.offeredStamp.id),
    }));
    res.json({ offers, myOffers: await serializeOffers(mine) });
  }),
);

/** Proposer un doublon contre un timbre manquant. Un bot peut accepter immédiatement. */
router.post(
  '/market/offers',
  ah(async (req: AuthedRequest, res) => {
    const { userStampId, wantedStampId } = z.object({ userStampId: z.string(), wantedStampId: z.string() }).parse(req.body);
    const us = await prisma.userStamp.findFirst({ where: { id: userStampId, userId: req.userId }, include: { stamp: true } });
    if (!us) throw new HttpError(404, 'Exemplaire introuvable');
    if (!us.isDuplicate) throw new HttpError(400, 'Seuls les doublons peuvent être proposés à l’échange');
    const wanted = await prisma.stamp.findUnique({ where: { id: wantedStampId } });
    if (!wanted) throw new HttpError(404, 'Timbre demandé introuvable');
    if (wanted.id === us.stampId) throw new HttpError(400, 'Impossible d’échanger un timbre contre lui-même');
    if (await isCopyEngaged(prisma, us.id)) throw new HttpError(400, 'Cet exemplaire est déjà proposé');

    const offer = await prisma.tradeOffer.create({ data: { ownerId: req.userId!, offeredUserStampId: us.id, wantedStampId: wanted.id } });

    if (botAcceptsTrade(us.stamp, wanted)) {
      const bots = await prisma.user.findMany({ where: { isBot: true } });
      if (bots.length) {
        const bot = pick(bots);
        await prisma.$transaction(async (tx) => {
          // Le bot « possède » toujours le timbre demandé (stock simulé).
          const botCopy = await tx.userStamp.create({ data: { userId: bot.id, stampId: wanted.id } });
          await tx.tradeOffer.update({ where: { id: offer.id }, data: { status: 'DONE' } });
          await transferUserStamp(tx, us.id, bot.id);
          await transferUserStamp(tx, botCopy.id, req.userId!);
          await logActivity(tx, { userId: req.userId!, kind: 'TRADE', stampId: wanted.id, otherStampId: us.stampId, counterparty: bot.username });
        });
        return res.json({ status: 'ACCEPTED', by: bot.username, received: toStampDTO(wanted) });
      }
    }
    res.json({ status: 'OPEN', offerId: offer.id });
  }),
);

/** Accepter l'offre d'un autre joueur (ou d'un bot). */
router.post(
  '/market/offers/:id/accept',
  ah(async (req: AuthedRequest, res) => {
    const received = await prisma.$transaction(async (tx) => {
      const offer = await tx.tradeOffer.findUnique({ where: { id: req.params.id } });
      if (!offer || offer.status !== 'OPEN') throw new HttpError(404, 'Offre indisponible');
      if (offer.ownerId === req.userId) throw new HttpError(400, 'Vous ne pouvez pas accepter votre propre offre');
      const myCopy = await pickCopyToGive(tx, req.userId!, offer.wantedStampId);
      if (!myCopy) throw new HttpError(400, 'Vous ne possédez pas le timbre demandé');
      const offered = await tx.userStamp.findUnique({ where: { id: offer.offeredUserStampId }, include: { stamp: true } });
      if (!offered || offered.userId !== offer.ownerId) {
        await tx.tradeOffer.update({ where: { id: offer.id }, data: { status: 'CANCELLED' } });
        throw new HttpError(410, 'Le timbre proposé n’est plus disponible');
      }
      // L'offre passe à DONE avant les transferts (qui annulent les offres et annonces ouvertes sur ces exemplaires).
      await tx.tradeOffer.update({ where: { id: offer.id }, data: { status: 'DONE' } });
      await transferUserStamp(tx, myCopy.id, offer.ownerId);
      await transferUserStamp(tx, offered.id, req.userId!);
      await normalizeDuplicates(tx, req.userId!, offered.stampId);
      const owner = await tx.user.findUniqueOrThrow({ where: { id: offer.ownerId } });
      const me = await tx.user.findUniqueOrThrow({ where: { id: req.userId } });
      await logActivity(tx, { userId: me.id, kind: 'TRADE', stampId: offered.stampId, otherStampId: myCopy.stampId, counterparty: owner.username });
      await logActivity(tx, { userId: owner.id, kind: 'TRADE', stampId: myCopy.stampId, otherStampId: offered.stampId, counterparty: me.username });
      return offered.stamp;
    });
    res.json({ status: 'DONE', received: toStampDTO(received) });
  }),
);

router.delete(
  '/market/offers/:id',
  ah(async (req: AuthedRequest, res) => {
    const offer = await prisma.tradeOffer.findFirst({ where: { id: req.params.id, ownerId: req.userId, status: 'OPEN' } });
    if (!offer) throw new HttpError(404, 'Offre introuvable');
    await prisma.tradeOffer.update({ where: { id: offer.id }, data: { status: 'CANCELLED' } });
    res.json({ status: 'CANCELLED' });
  }),
);

export default router;
