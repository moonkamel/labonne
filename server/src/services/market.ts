import type { Stamp } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { rarityRank } from '../lib/rarity';
import { pick, type Rng } from '../lib/random';

/**
 * Un bot accepte un échange s'il n'y perd pas trop : le timbre demandé ne doit pas
 * être d'une rareté supérieure, et sa cote ne doit pas dépasser 1,5× celle du timbre offert (+5 € de tolérance).
 */
export function botAcceptsTrade(offered: Pick<Stamp, 'rarity' | 'coteEur'>, wanted: Pick<Stamp, 'rarity' | 'coteEur'>): boolean {
  if (rarityRank(wanted.rarity) > rarityRank(offered.rarity)) return false;
  return wanted.coteEur <= offered.coteEur * 1.5 + 5;
}

const MIN_BOT_OFFERS = 6;

/**
 * Marché simulé : garantit qu'il y a toujours quelques offres de bots ouvertes,
 * pensées pour être intéressantes pour le joueur (on demande de préférence un
 * timbre qu'il a en double, on propose un timbre qu'il n'a pas ou qu'il souhaite).
 */
export async function ensureBotOffers(userId: string, rng: Rng = Math.random) {
  const open = await prisma.tradeOffer.count({ where: { status: 'OPEN', owner: { isBot: true } } });
  if (open >= MIN_BOT_OFFERS) return;
  const bots = await prisma.user.findMany({ where: { isBot: true } });
  if (!bots.length) return;
  const stamps = await prisma.stamp.findMany({ where: { rarity: { in: ['COMMON', 'UNCOMMON', 'RARE', 'EPIC'] } } });
  const myCopies = await prisma.userStamp.findMany({ where: { userId }, include: { stamp: true } });
  const ownedIds = new Set(myCopies.map((c) => c.stampId));
  const myDuplicates = myCopies.filter((c) => c.isDuplicate).map((c) => c.stamp);
  const wishIds = new Set((await prisma.wish.findMany({ where: { userId } })).map((w) => w.stampId));

  for (let i = open; i < MIN_BOT_OFFERS; i++) {
    const bot = pick(bots, rng);
    const missing = stamps.filter((s) => !ownedIds.has(s.id));
    const wished = stamps.filter((s) => wishIds.has(s.id));
    // Une offre sur deux porte sur un timbre de la liste de souhaits du joueur.
    const offered = pick(wished.length && rng() < 0.5 ? wished : missing.length ? missing : stamps, rng);
    const candidates = (myDuplicates.length ? myDuplicates : stamps).filter(
      (s) => s.id !== offered.id && Math.abs(rarityRank(s.rarity) - rarityRank(offered.rarity)) <= 1,
    );
    const wanted = pick(candidates.length ? candidates : stamps.filter((s) => s.id !== offered.id), rng);
    const copy = await prisma.userStamp.create({ data: { userId: bot.id, stampId: offered.id, isDuplicate: true } });
    await prisma.tradeOffer.create({ data: { ownerId: bot.id, offeredUserStampId: copy.id, wantedStampId: wanted.id } });
  }
}
