import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { rarityRank } from '../lib/rarity';
import { pick } from '../lib/random';
import { toStampDTO } from '../lib/stamps';
import { DUEL_REWARDS, resolveDuel } from '../services/duel';
import { requireAuth, type AuthedRequest } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const REASONS: Record<string, string> = {
  COTE: 'La cote la plus élevée l’emporte.',
  RARITY: 'Cotes égales : la rareté tranche.',
  YEAR: 'Cotes et raretés égales : le timbre le plus ancien gagne.',
  IDENTICAL: 'Timbres identiques : match nul.',
};

router.post(
  '/duels',
  ah(async (req: AuthedRequest, res) => {
    const { stampId, mode } = z.object({ stampId: z.string(), mode: z.enum(['AI', 'PVP']).default('AI') }).parse(req.body);
    const mine = await prisma.userStamp.findFirst({ where: { userId: req.userId, stampId }, include: { stamp: true } });
    if (!mine) throw new HttpError(400, 'Vous ne possédez pas ce timbre');
    const myRank = rarityRank(mine.stamp.rarity);

    let opponentName = 'IA Conservateur';
    let opponentStamp = null as null | (typeof mine)['stamp'];

    if (mode === 'PVP') {
      // Matchmaking basique : un autre joueur humain au hasard, qui « joue » une carte de sa collection
      // proche en rareté de la nôtre (ou au hasard s'il n'en a pas).
      const others = await prisma.user.findMany({ where: { id: { not: req.userId }, isBot: false, stamps: { some: {} } }, select: { id: true, username: true } });
      if (others.length) {
        const opp = pick(others);
        const cards = await prisma.userStamp.findMany({ where: { userId: opp.id }, include: { stamp: true } });
        const close = cards.filter((c) => Math.abs(rarityRank(c.stamp.rarity) - myRank) <= 1);
        opponentStamp = pick(close.length ? close : cards).stamp;
        opponentName = opp.username;
      }
    }
    if (!opponentStamp) {
      // L'IA choisit un timbre du catalogue de rareté proche (±1) pour un duel équilibré.
      const all = await prisma.stamp.findMany();
      const close = all.filter((s) => Math.abs(rarityRank(s.rarity) - myRank) <= 1 && s.id !== mine.stampId);
      opponentStamp = pick(close.length ? close : all);
    }

    const outcome = resolveDuel(mine.stamp, opponentStamp);
    const result = outcome.winner === 'A' ? 'WIN' : outcome.winner === 'B' ? 'LOSS' : 'DRAW';
    const reward = DUEL_REWARDS[result];

    const [duel, user] = await prisma.$transaction([
      prisma.duel.create({
        data: {
          userId: req.userId!,
          playerStampId: mine.stampId,
          opponentStampId: opponentStamp.id,
          opponentName,
          result,
          reason: outcome.reason,
          reward,
        },
      }),
      prisma.user.update({ where: { id: req.userId }, data: { coins: { increment: reward } } }),
    ]);

    res.json({
      duel: { id: duel.id, result, reason: outcome.reason, reasonText: REASONS[outcome.reason], reward, opponentName },
      playerStamp: toStampDTO(mine.stamp),
      opponentStamp: toStampDTO(opponentStamp),
      coins: user.coins,
    });
  }),
);

router.get(
  '/duels',
  ah(async (req: AuthedRequest, res) => {
    const duels = await prisma.duel.findMany({ where: { userId: req.userId }, orderBy: { createdAt: 'desc' }, take: 20 });
    const ids = [...new Set(duels.flatMap((d) => [d.playerStampId, d.opponentStampId]))];
    const stamps = new Map((await prisma.stamp.findMany({ where: { id: { in: ids } } })).map((s) => [s.id, toStampDTO(s)]));
    const stats = await prisma.duel.groupBy({ by: ['result'], where: { userId: req.userId }, _count: true });
    res.json({
      duels: duels.map((d) => ({ ...d, playerStamp: stamps.get(d.playerStampId), opponentStamp: stamps.get(d.opponentStampId) })),
      stats: Object.fromEntries(stats.map((s) => [s.result, s._count])),
    });
  }),
);

export default router;
