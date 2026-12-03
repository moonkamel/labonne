import { Router } from 'express';
import type { Prisma, Stamp } from '@prisma/client';
import { z } from 'zod';
import { optionalAuth, type AuthedRequest } from '../middleware/auth';
import { REGIONS } from '../../prisma/data/catalog';
import { prisma } from '../lib/prisma';
import { ah, HttpError } from '../lib/http';
import { toStampDTO } from '../lib/stamps';
import { renderStampSvg } from '../services/art';

const router = Router();

const RARITY_ORDER = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];

const listQuery = z.object({
  q: z.string().trim().max(80).optional(),
  country: z.string().optional(),
  region: z.string().optional(),
  rarity: z.string().optional(),
  album: z.string().optional(),
  theme: z.string().optional(),
  yearMin: z.coerce.number().int().optional(),
  yearMax: z.coerce.number().int().optional(),
  /** 1 : seulement les timbres possédés ; 0 : seulement les manquants (connexion requise). */
  owned: z.enum(['0', '1']).optional(),
  wished: z.enum(['1']).optional(),
  ids: z.string().optional(),
  sort: z.enum(['number', 'year', 'year-desc', 'cote', 'rarity', 'name']).default('number'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(60),
});

/**
 * Catalogue (public), paginé : jusqu'à 100 000 timbres, on ne renvoie jamais tout.
 * Filtres : recherche texte, pays, région, rareté, album, thème, période, possédés/manquants.
 */
router.get(
  '/stamps',
  optionalAuth,
  ah(async (req: AuthedRequest, res) => {
    const f = listQuery.parse(req.query);
    const and: Prisma.StampWhereInput[] = [];
    if (f.q) {
      const words = f.q.split(/\s+/).slice(0, 5);
      for (const w of words) {
        const n = Number(w);
        and.push({
          OR: [
            { name: { contains: w } },
            { country: { contains: w } },
            { catalogRef: { contains: w } },
            { faceValue: { contains: w } },
            ...(Number.isInteger(n) && n > 1800 && n < 2100 ? [{ year: n }] : []),
            ...(w.startsWith('#') && Number.isInteger(Number(w.slice(1))) ? [{ number: Number(w.slice(1)) }] : []),
          ],
        });
      }
    }
    if (f.country) and.push({ country: f.country });
    if (f.region) and.push({ region: f.region });
    if (f.rarity) and.push({ rarity: { in: f.rarity.split(',') } });
    if (f.album) and.push({ album: { slug: f.album } });
    if (f.theme) and.push({ themes: { contains: JSON.stringify(f.theme) } });
    if (f.yearMin != null) and.push({ year: { gte: f.yearMin } });
    if (f.yearMax != null) and.push({ year: { lte: f.yearMax } });
    if (f.ids) and.push({ id: { in: f.ids.split(',').slice(0, 200) } });
    if (f.owned || f.wished) {
      if (!req.userId) throw new HttpError(401, 'Authentification requise');
      if (f.owned === '1') and.push({ owners: { some: { userId: req.userId } } });
      if (f.owned === '0') and.push({ owners: { none: { userId: req.userId } } });
      if (f.wished) {
        const wishes = await prisma.wish.findMany({ where: { userId: req.userId }, select: { stampId: true } });
        and.push({ id: { in: wishes.map((w) => w.stampId) } });
      }
    }
    const where: Prisma.StampWhereInput = and.length ? { AND: and } : {};
    const orderBy: Prisma.StampOrderByWithRelationInput[] = {
      number: [{ number: 'asc' as const }],
      year: [{ year: 'asc' as const }, { number: 'asc' as const }],
      'year-desc': [{ year: 'desc' as const }, { number: 'asc' as const }],
      cote: [{ coteEur: 'desc' as const }, { number: 'asc' as const }],
      rarity: [{ coteEur: 'desc' as const }],
      name: [{ name: 'asc' as const }],
    }[f.sort];
    if (f.sort === 'rarity') {
      // Tri par rareté décroissante : une requête par rareté, du légendaire au commun.
      const total = await prisma.stamp.count({ where });
      const out = [];
      let skip = (f.page - 1) * f.limit;
      for (const r of [...RARITY_ORDER].reverse()) {
        if (out.length >= f.limit) break;
        const w = { AND: [where, { rarity: r }] };
        const n = await prisma.stamp.count({ where: w });
        if (skip >= n) {
          skip -= n;
          continue;
        }
        out.push(...(await prisma.stamp.findMany({ where: w, include: ALBUM, orderBy: [{ coteEur: 'desc' }, { number: 'asc' }], skip, take: f.limit - out.length })));
        skip = 0;
      }
      return res.json(page(out, total, f.page, f.limit));
    }
    const [total, stamps] = await Promise.all([
      prisma.stamp.count({ where }),
      prisma.stamp.findMany({ where, include: ALBUM, orderBy, skip: (f.page - 1) * f.limit, take: f.limit }),
    ]);
    res.json(page(stamps, total, f.page, f.limit));
  }),
);

const ALBUM = { album: { select: { slug: true, name: true } } } as const;
function page(stamps: (Stamp & { album: { slug: string; name: string } })[], total: number, p: number, limit: number) {
  return { stamps: stamps.map((s) => ({ ...toStampDTO(s), album: s.album })), total, page: p, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Facettes du catalogue (pays, régions, raretés, thèmes, bornes d'années), mises en cache. */
let facetCache: { key: string; at: number; data: unknown } | null = null;
router.get(
  '/stamps/facets',
  ah(async (_req, res) => {
    const total = await prisma.stamp.count();
    const last = await prisma.stamp.findFirst({ orderBy: { number: 'desc' }, select: { number: true, id: true } });
    const key = `${total}:${last?.id}`;
    if (!facetCache || facetCache.key !== key || Date.now() - facetCache.at > 3_600_000) {
      const [byCountry, byRegion, byRarity, years, themeRows] = await Promise.all([
        prisma.stamp.groupBy({ by: ['country', 'region'], _count: { _all: true } }),
        prisma.stamp.groupBy({ by: ['region'], _count: { _all: true } }),
        prisma.stamp.groupBy({ by: ['rarity'], _count: { _all: true } }),
        prisma.stamp.aggregate({ _min: { year: true }, _max: { year: true } }),
        prisma.stamp.groupBy({ by: ['themes'], _count: { _all: true } }),
      ]);
      const themes = new Map<string, number>();
      for (const t of themeRows) for (const name of JSON.parse(t.themes) as string[]) themes.set(name, (themes.get(name) ?? 0) + t._count._all);
      facetCache = {
        key,
        at: Date.now(),
        data: {
          total,
          countries: byCountry.map((c) => ({ name: c.country, region: c.region, count: c._count._all })).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
          regions: byRegion.map((r) => ({ key: r.region, name: REGIONS[r.region] ?? r.region, count: r._count._all })).sort((a, b) => b.count - a.count),
          rarities: Object.fromEntries(byRarity.map((r) => [r.rarity, r._count._all])),
          themes: [...themes].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
          yearMin: years._min.year,
          yearMax: years._max.year,
        },
      };
    }
    res.json(facetCache.data);
  }),
);

/** Vitrine (page de connexion) : quelques timbres mythiques ou, à défaut, les plus rares. */
router.get(
  '/stamps/showcase',
  ah(async (req, res) => {
    const slugs = String(req.query.slugs ?? '').split(',').filter(Boolean).slice(0, 30);
    const [chosen, top] = await Promise.all([
      slugs.length ? prisma.stamp.findMany({ where: { slug: { in: slugs } }, include: ALBUM }) : [],
      prisma.stamp.findMany({ where: { rarity: { in: ['LEGENDARY', 'EPIC'] }, coteEstimated: false }, include: ALBUM, orderBy: { coteEur: 'desc' }, take: 24 }),
    ]);
    const wall = await prisma.stamp.findMany({ where: { NOT: { imageUrl: { endsWith: '.svg' } } }, include: ALBUM, orderBy: { number: 'asc' }, take: 36 });
    res.json({ chosen: page(chosen, chosen.length, 1, 30).stamps, top: page(top, top.length, 1, 24).stamps, wall: page(wall, wall.length, 1, 36).stamps });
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
