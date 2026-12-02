import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { toStampDTO } from '../lib/stamps';
import { renderStampSvg } from '../services/art';

const router = Router();

/** Catalogue complet (public) avec filtres optionnels. */
router.get(
  '/stamps',
  ah(async (req, res) => {
    const { country, rarity, album, theme } = req.query as Record<string, string | undefined>;
    const stamps = await prisma.stamp.findMany({
      where: {
        ...(country ? { country } : {}),
        ...(rarity ? { rarity } : {}),
        ...(album ? { album: { slug: album } } : {}),
      },
      include: { album: { select: { slug: true, name: true } } },
      orderBy: [{ year: 'asc' }],
    });
    const out = stamps
      .map((s) => ({ ...toStampDTO(s), album: s.album }))
      .filter((s) => !theme || s.themes.includes(theme));
    res.json({ stamps: out });
  }),
);

router.get(
  '/stamps/:id',
  ah(async (req, res) => {
    const s = await prisma.stamp.findFirst({
      where: { OR: [{ id: req.params.id }, { slug: req.params.id }] },
      include: { album: { select: { slug: true, name: true } } },
    });
    if (!s) throw new HttpError(404, 'Timbre introuvable');
    res.json({ stamp: { ...toStampDTO(s), album: s.album } });
  }),
);

/** Vignette SVG générée pour chaque timbre (pas de dépendance à des images externes). */
router.get(
  '/art/:slug.svg',
  ah(async (req, res) => {
    const s = await prisma.stamp.findUnique({ where: { slug: req.params.slug } });
    if (!s) throw new HttpError(404, 'Timbre introuvable');
    res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(renderStampSvg(s));
  }),
);

export default router;
