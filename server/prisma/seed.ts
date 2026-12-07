/**
 * Seed Philadex : 70 timbres édités + le catalogue étendu Commons (≈ 1 000),
 * leurs albums et boosters, quelques bots pour le marché simulé. Idempotent (upsert par slug).
 *
 *   npx prisma db seed
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { allStamps, albums, boosters } from './data';
import { loadCatalog, catalogBoosters, regionOf, relativeRarities, REGION_COLORS } from './data/catalog';
import { computeRarity } from '../src/lib/rarity';
import { seededRng, pick } from '../src/lib/random';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const IMAGES_DIR = join(here, '..', 'public', 'stamps');

interface ImageCredit { file?: string; url?: string; author: string; license: string; source: string }
/** Photos Colnect des timbres édités sans photo libre (`python -m timbres_catalog colnect --phase images`). */
export const COLNECT_EDITED_IMAGES =
  process.env.COLNECT_EDITED_IMAGES ?? join(here, '..', '..', 'catalog', 'data', 'colnect', 'edited-images.json');

export function loadCredits(): Record<string, ImageCredit> {
  const f = join(here, 'data', 'images.json');
  const commons: Record<string, ImageCredit> = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  // Commons d'abord (licence libre) ; Colnect seulement pour les timbres qui n'ont rien d'autre.
  const colnect: Record<string, ImageCredit> = existsSync(COLNECT_EDITED_IMAGES)
    ? JSON.parse(readFileSync(COLNECT_EDITED_IMAGES, 'utf8'))
    : {};
  return { ...colnect, ...commons };
}

const EDITED_ALBUM_REGIONS: Record<string, string> = {
  'classiques-francais': 'europe', colonies: 'monde', monaco: 'europe', europe: 'europe', ameriques: 'ameriques', themes: 'monde',
};

export async function seed(prisma: PrismaClient, { log = true, withCatalog = true } = {}) {
  const catalog = withCatalog ? loadCatalog() : { albums: [], stamps: [], massive: false };
  const albumIds = new Map<string, string>();
  for (const [position, a] of albums.entries()) {
    const row = await prisma.album.upsert({
      where: { slug: a.slug },
      update: { name: a.name, description: a.description, rewardCoins: a.rewardCoins, position, region: EDITED_ALBUM_REGIONS[a.slug] ?? 'monde' },
      create: { slug: a.slug, name: a.name, description: a.description, rewardCoins: a.rewardCoins, position, region: EDITED_ALBUM_REGIONS[a.slug] ?? 'monde' },
    });
    albumIds.set(a.slug, row.id);
  }

  const credits = loadCredits();
  for (const [index, s] of allStamps.entries()) {
    const img = credits[s.slug];
    // Fichier local en priorité, sinon vignette Commons affichée à distance.
    const local = img?.file && existsSync(join(IMAGES_DIR, img.file)) ? `/api/images/${img.file}` : null;
    const imgUrl = local ?? img?.url ?? null;
    const hasImage = !!imgUrl;
    if (!s.history || !s.source) throw new Error(`Fiche historique manquante pour ${s.slug}`);
    const data = {
      number: index + 1,
      name: s.name,
      country: s.country,
      year: s.year,
      designer: s.designer ?? null,
      printing: s.printing ?? null,
      tirage: s.tirage ?? null,
      coteEur: s.coteEur,
      rarity: computeRarity(s),
      // Image réelle (Wikimedia Commons) si disponible, sinon vignette SVG générée.
      imageUrl: imgUrl ?? `/api/art/${s.slug}.svg`,
      imageAuthor: hasImage ? img!.author : null,
      imageLicense: hasImage ? img!.license : null,
      imageSource: hasImage ? img!.source : null,
      faceValue: s.faceValue,
      color: s.color,
      history: s.history,
      source: s.source,
      funFact: s.funFact ?? null,
      themes: JSON.stringify(s.themes),
      region: regionOf(s.country),
      albumId: albumIds.get(s.album)!,
    };
    await prisma.stamp.upsert({ where: { slug: s.slug }, update: data, create: { slug: s.slug, ...data } });
  }

  // Catalogue étendu (Wikimedia Commons) : numéros 71 et suivants.
  const offset = albums.length;
  for (const [i, a] of catalog.albums.entries()) {
    const data = {
      name: a.name,
      description: `${a.count} timbre${a.count > 1 ? 's' : ''} de ${a.country} issus de Wikimedia Commons (fiches courtes, cote estimée).`,
      rewardCoins: Math.max(50, Math.round((a.count * 8) / 50) * 50),
      position: offset + i,
      country: a.country,
      region: a.region,
    };
    const row = await prisma.album.upsert({ where: { slug: a.slug }, update: data, create: { slug: a.slug, ...data } });
    albumIds.set(a.slug, row.id);
  }
  const rarities = relativeRarities(catalog.stamps.map((s) => s.cote_eur));
  const catalogData = catalog.stamps.map((s, i) => ({
    slug: s.slug,
    number: allStamps.length + i + 1,
    name: s.name,
    country: s.country,
    year: s.year,
    designer: s.designer ?? null,
    printing: s.printing ?? null,
    tirage: s.tirage ?? null,
    coteEur: s.cote_eur,
    coteEstimated: s.cote_estimated,
    catalogRef: s.catalog_ref,
    rarity: rarities[i],
    imageUrl: s.image_url,
    imageAuthor: s.image_author,
    imageLicense: s.image_license,
    imageSource: s.source_url,
    faceValue: s.face_value,
    color: REGION_COLORS[s.region ?? 'monde'] ?? '#5d4037',
    history: s.history,
    source: s.source,
    funFact: null,
    themes: JSON.stringify(s.themes),
    region: s.region ?? 'monde',
    albumId: albumIds.get(s.album)!,
  }));
  const existing = new Set((await prisma.stamp.findMany({ select: { slug: true } })).map((r) => r.slug));
  const fresh = catalogData.filter((d) => !existing.has(d.slug));
  for (let i = 0; i < fresh.length; i += 2000) await prisma.stamp.createMany({ data: fresh.slice(i, i + 2000) });
  const stale = catalogData.filter((d) => existing.has(d.slug));
  for (let i = 0; i < stale.length; i += 500) {
    await prisma.$transaction(stale.slice(i, i + 500).map(({ slug, ...update }) => prisma.stamp.update({ where: { slug }, data: update })));
  }
  // Albums devenus vides (ex. passage au catalogue massif) : supprimés s'ils n'ont jamais été réclamés.
  await prisma.album.deleteMany({ where: { stamps: { none: {} }, claims: { none: {} } } });
  if (log && catalog.massive) console.log(`  catalogue massif : ${catalog.stamps.length} timbres, ${catalog.albums.length} albums`);

  const allBoosters = [...boosters, ...catalogBoosters];
  for (const b of allBoosters) {
    const data = { name: b.name, description: b.description, priceCoins: b.priceCoins, pool: JSON.stringify(b.pool), cardsPerBooster: 5 };
    await prisma.booster.upsert({ where: { slug: b.slug }, update: data, create: { slug: b.slug, ...data } });
  }
  await prisma.booster.deleteMany({ where: { slug: { notIn: allBoosters.map((b) => b.slug) } } });

  // Bots du marché simulé : chacun possède une petite collection avec des doublons.
  const botNames = ['Philatelix', 'Mme Oblitération', 'Le Dentelé', 'Capitaine Tête-Bêche'];
  const rng = seededRng(1849);
  const stamps = await prisma.stamp.findMany({ where: { rarity: { in: ['COMMON', 'UNCOMMON', 'RARE'] } }, take: 3000 });
  const passwordHash = await bcrypt.hash(`bot-${Date.now()}-${Math.random()}`, 4);
  for (const username of botNames) {
    const email = `${username.toLowerCase().replace(/[^a-z]/g, '')}@bots.timbres-masters.local`;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) continue;
    const bot = await prisma.user.create({ data: { email, username, passwordHash, isBot: true, coins: 0, freeBoosters: 0 } });
    const owned = new Set<string>();
    for (let i = 0; i < 18; i++) {
      const s = pick(stamps, rng);
      await prisma.userStamp.create({ data: { userId: bot.id, stampId: s.id, isDuplicate: owned.has(s.id) } });
      owned.add(s.id);
    }
  }

  if (log) {
    const [n, a, b] = await Promise.all([prisma.stamp.count(), prisma.album.count(), prisma.booster.count()]);
    console.log(`✔ Seed terminé : ${n} timbres, ${a} albums, ${b} boosters.`);
  }
}

const isMain = process.argv[1] && /seed\.ts$/.test(process.argv[1]);
if (isMain) {
  const prisma = new PrismaClient();
  seed(prisma)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
