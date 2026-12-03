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

router.get(
  '/albums',
  ah(async (req: AuthedRequest, res) => {
    const [albums, owned, claims] = await Promise.all([
      prisma.album.findMany({ orderBy: { position: 'asc' }, include: { stamps: { select: { id: true } } } }),
      prisma.userStamp.findMany({ where: { userId: req.userId }, select: { stampId: true }, distinct: ['stampId'] }),
      prisma.albumClaim.findMany({ where: { userId: req.userId } }),
    ]);
    const ownedSet = new Set(owned.map((o) => o.stampId));
    const claimed = new Set(claims.map((c) => c.albumId));
    res.json({
      albums: albums.map((a) => {
        const total = a.stamps.length;
        const ownedCount = a.stamps.filter((s) => ownedSet.has(s.id)).length;
        return {
          id: a.id,
          slug: a.slug,
          name: a.name,
          description: a.description,
          rewardCoins: a.rewardCoins,
          stampIds: a.stamps.map((s) => s.id),
          total,
          owned: ownedCount,
          complete: ownedCount === total,
          claimed: claimed.has(a.id),
        };
      }),
    });
  }),
);

router.post(
  '/albums/:id/claim',
  ah(async (req: AuthedRequest, res) => {
    const album = await prisma.album.findFirst({ where: { OR: [{ id: req.params.id }, { slug: req.params.id }] }, include: { stamps: { select: { id: true } } } });
    if (!album) throw new HttpError(404, 'Album introuvable');
    const owned = await prisma.userStamp.findMany({
      where: { userId: req.userId, stampId: { in: album.stamps.map((s) => s.id) } },
      distinct: ['stampId'],
    });
    if (owned.length < album.stamps.length) throw new HttpError(400, 'Album incomplet');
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
