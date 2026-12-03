import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { matchesPool, toStampDTO, type PoolFilter } from '../lib/stamps';
import { drawCards } from '../services/draw';
import { requireAuth, type AuthedRequest } from '../middleware/auth';
import { fulfillWish } from '../services/ownership';

const router = Router();

router.get(
  '/boosters',
  ah(async (_req, res) => {
    const [boosters, stamps] = await Promise.all([
      prisma.booster.findMany({ orderBy: { priceCoins: 'asc' } }),
      prisma.stamp.findMany({ include: { album: { select: { slug: true } } } }),
    ]);
    const dtos = stamps.map((s) => ({ ...toStampDTO(s), albumSlug: s.album.slug }));
    res.json({
      boosters: boosters.map((b) => {
        const pool = JSON.parse(b.pool) as PoolFilter;
        return { ...b, pool, poolSize: dtos.filter((s) => matchesPool(s, pool)).length };
      }),
    });
  }),
);

router.post(
  '/boosters/:id/open',
  requireAuth,
  ah(async (req: AuthedRequest, res) => {
    const { useFree } = z.object({ useFree: z.boolean().optional() }).parse(req.body ?? {});
    const booster = await prisma.booster.findFirst({ where: { OR: [{ id: req.params.id }, { slug: req.params.id }] } });
    if (!booster) throw new HttpError(404, 'Booster introuvable');

    const stamps = await prisma.stamp.findMany({ include: { album: { select: { slug: true } } } });
    const pool = stamps
      .map((s) => ({ ...toStampDTO(s), albumSlug: s.album.slug }))
      .filter((s) => matchesPool(s, JSON.parse(booster.pool)));
    const drawn = drawCards(pool, booster.cardsPerBooster);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: req.userId } });
      if (useFree) {
        if (user.freeBoosters <= 0) throw new HttpError(400, 'Plus de booster gratuit disponible');
        await tx.user.update({ where: { id: user.id }, data: { freeBoosters: { decrement: 1 } } });
      } else {
        if (user.coins < booster.priceCoins) throw new HttpError(400, 'Pièces insuffisantes');
        await tx.user.update({ where: { id: user.id }, data: { coins: { decrement: booster.priceCoins } } });
      }
      const owned = new Set(
        (await tx.userStamp.findMany({ where: { userId: user.id, stampId: { in: drawn.map((d) => d.id) } }, select: { stampId: true } })).map(
          (u) => u.stampId,
        ),
      );
      const cards = [];
      for (const stamp of drawn) {
        const isDuplicate = owned.has(stamp.id);
        const us = await tx.userStamp.create({ data: { userId: user.id, stampId: stamp.id, isDuplicate } });
        owned.add(stamp.id);
        if (!isDuplicate) await fulfillWish(tx, user.id, stamp.id);
        cards.push({ userStampId: us.id, isDuplicate, isNew: !isDuplicate, stamp });
      }
      const updated = await tx.user.findUniqueOrThrow({ where: { id: user.id } });
      return { cards, coins: updated.coins, freeBoosters: updated.freeBoosters };
    });
    res.json(result);
  }),
);

export default router;
