import type { Stamp } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { rarityRank } from '../lib/rarity';
import { pick, type Rng } from '../lib/random';
import { randomMissing, randomWhere } from './draw';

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
  const tradable = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC'];
  const base = { rarity: { in: tradable } };
  const myCopies = await prisma.userStamp.findMany({ where: { userId }, include: { stamp: true } });
  const myDuplicates = myCopies.filter((c) => c.isDuplicate && tradable.includes(c.stamp.rarity)).map((c) => c.stamp);
  const ownedIds = new Set(myCopies.map((c) => c.stampId));
  const wishIds = (await prisma.wish.findMany({ where: { userId } })).map((w) => w.stampId);
  const wished = await prisma.stamp.findMany({ where: { id: { in: wishIds }, ...base } });

  for (let i = open; i < MIN_BOT_OFFERS; i++) {
    const bot = pick(bots, rng);
    // Une offre sur deux porte sur un timbre de la liste de souhaits du joueur, sinon un timbre qui lui manque.
    const offered =
      (wished.length && rng() < 0.5 ? pick(wished, rng) : null) ??
      (await randomMissing(prisma, base, ownedIds, rng));
    if (!offered) return;
    const rank = rarityRank(offered.rarity);
    const near = tradable.filter((r) => Math.abs(rarityRank(r) - rank) <= 1);
    const candidates = myDuplicates.filter((s) => s.id !== offered.id && near.includes(s.rarity));
    const wanted =
      (candidates.length ? pick(candidates, rng) : null) ??
      (await randomWhere(prisma, { rarity: { in: near }, id: { not: offered.id } }, rng)) ??
      (await randomWhere(prisma, { id: { not: offered.id } }, rng));
    if (!wanted) return;
    const copy = await prisma.userStamp.create({ data: { userId: bot.id, stampId: offered.id, isDuplicate: true } });
    await prisma.tradeOffer.create({ data: { ownerId: bot.id, offeredUserStampId: copy.id, wantedStampId: wanted.id } });
  }
}
