/**
 * Seed Timbres Masters : 70 timbres réels, 6 albums, 6 boosters, quelques bots
 * pour le marché simulé. Idempotent (upsert par slug).
 *
 *   npx prisma db seed
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { allStamps, albums, boosters } from './data';
import { computeRarity } from '../src/lib/rarity';
import { seededRng, pick } from '../src/lib/random';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const IMAGES_DIR = join(here, '..', 'public', 'stamps');

interface ImageCredit { file: string; author: string; license: string; source: string }
function loadCredits(): Record<string, ImageCredit> {
  const f = join(here, 'data', 'images.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
}

export async function seed(prisma: PrismaClient, { log = true } = {}) {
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
    const hasImage = img && existsSync(join(IMAGES_DIR, img.file));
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
      imageUrl: hasImage ? `/api/images/${img.file}` : `/api/art/${s.slug}.svg`,
      imageAuthor: hasImage ? img.author : null,
      imageLicense: hasImage ? img.license : null,
      imageSource: hasImage ? img.source : null,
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

  for (const b of boosters) {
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
