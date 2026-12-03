/**
 * Seed Timbres Masters : 70 timbres édités + le catalogue étendu Commons (≈ 1 000),
 * leurs albums et boosters, quelques bots pour le marché simulé. Idempotent (upsert par slug).
 *
 *   npx prisma db seed
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { allStamps, albums, boosters } from './data';
import { catalog as fullCatalog, catalogBoosters, COUNTRY_COLORS } from './data/catalog';
import { computeRarity } from '../src/lib/rarity';
import { seededRng, pick } from '../src/lib/random';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const IMAGES_DIR = join(here, '..', 'public', 'stamps');

interface ImageCredit { file?: string; url?: string; author: string; license: string; source: string }
function loadCredits(): Record<string, ImageCredit> {
  const f = join(here, 'data', 'images.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
}

export async function seed(prisma: PrismaClient, { log = true, withCatalog = true } = {}) {
  const catalog = withCatalog ? fullCatalog : { albums: [], stamps: [] };
  const albumIds = new Map<string, string>();
  for (const [position, a] of albums.entries()) {
    const row = await prisma.album.upsert({
      where: { slug: a.slug },
      update: { name: a.name, description: a.description, rewardCoins: a.rewardCoins, position },
      create: { slug: a.slug, name: a.name, description: a.description, rewardCoins: a.rewardCoins, position },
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
      albumId: albumIds.get(s.album)!,
    };
    await prisma.stamp.upsert({ where: { slug: s.slug }, update: data, create: { slug: s.slug, ...data } });
  }

  // Catalogue étendu (Wikimedia Commons) : un album par pays, numéros 71 et suivants.
  for (const [i, a] of catalog.albums.entries()) {
    const data = {
      name: a.name,
      description: `${a.count} timbres de ${a.country} issus de Wikimedia Commons (fiches courtes, cote estimée).`,
      rewardCoins: Math.round(a.count * 8 / 50) * 50,
      position: albums.length + i,
    };
    const row = await prisma.album.upsert({ where: { slug: a.slug }, update: data, create: { slug: a.slug, ...data } });
    albumIds.set(a.slug, row.id);
  }
  const catalogData = catalog.stamps.map((s, i) => ({
    slug: s.slug,
    number: allStamps.length + i + 1,
    name: s.name,
    country: s.country,
    year: s.year,
    designer: null,
    printing: null,
    tirage: null,
    coteEur: s.cote_eur,
    coteEstimated: s.cote_estimated,
    catalogRef: s.catalog_ref,
    rarity: computeRarity({ coteEur: s.cote_eur, year: s.year }),
    imageUrl: s.image_url,
    imageAuthor: s.image_author,
    imageLicense: s.image_license,
    imageSource: s.source_url,
    faceValue: s.face_value,
    color: COUNTRY_COLORS[s.album] ?? '#5d4037',
    history: s.history,
    source: s.source,
    funFact: null,
    themes: JSON.stringify(s.themes),
    albumId: albumIds.get(s.album)!,
  }));
  const existing = new Set((await prisma.stamp.findMany({ select: { slug: true } })).map((r) => r.slug));
  const fresh = catalogData.filter((d) => !existing.has(d.slug));
  if (fresh.length) await prisma.stamp.createMany({ data: fresh });
  for (const d of catalogData.filter((d) => existing.has(d.slug))) {
    const { slug, ...update } = d;
    await prisma.stamp.update({ where: { slug }, data: update });
  }

  for (const b of [...boosters, ...(catalog.stamps.length ? catalogBoosters : [])]) {
    const data = { name: b.name, description: b.description, priceCoins: b.priceCoins, pool: JSON.stringify(b.pool), cardsPerBooster: 5 };
    await prisma.booster.upsert({ where: { slug: b.slug }, update: data, create: { slug: b.slug, ...data } });
  }

  // Bots du marché simulé : chacun possède une petite collection avec des doublons.
  const botNames = ['Philatelix', 'Mme Oblitération', 'Le Dentelé', 'Capitaine Tête-Bêche'];
  const rng = seededRng(1849);
  const stamps = await prisma.stamp.findMany({ where: { rarity: { in: ['COMMON', 'UNCOMMON', 'RARE'] } } });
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
