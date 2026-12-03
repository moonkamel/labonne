import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { pick, type Rng } from '../lib/random';
import { randomMissing, randomWhere } from './draw';
import { botBuyChance, marketPrice } from '../lib/pricing';
import { logActivity, transferUserStamp } from './ownership';

type Tx = Prisma.TransactionClient;

const MIN_BOT_LISTINGS = 8;
/** Délai avant qu'un bot ne regarde une annonce de joueur au-dessus du prix « bonne affaire ». */
const BOT_BROWSE_DELAY_MS = 60_000;

/** Poids de mise en vente par rareté : les légendaires restent exceptionnelles. */
const LISTING_WEIGHT: Record<string, number> = { COMMON: 30, UNCOMMON: 25, RARE: 18, EPIC: 8, LEGENDARY: 2 };

function weightedPick<T extends { rarity: string }>(items: T[], rng: Rng): T {
  const total = items.reduce((s, i) => s + LISTING_WEIGHT[i.rarity], 0);
  let r = rng() * total;
  for (const i of items) {
    r -= LISTING_WEIGHT[i.rarity];
    if (r <= 0) return i;
  }
  return items[items.length - 1];
}

/**
 * Bourse simulée : maintient un stock d'annonces de bots. Une annonce sur deux cible
 * la liste de souhaits du joueur (s'il en a une), sinon un timbre qui lui manque.
 * Les prix varient de −5 % à +25 % autour du prix de marché.
 */
export async function ensureBotListings(userId: string, rng: Rng = Math.random) {
  const open = await prisma.listing.count({ where: { status: 'OPEN', seller: { isBot: true } } });
  if (open >= MIN_BOT_LISTINGS) return;
  const bots = await prisma.user.findMany({ where: { isBot: true } });
  if (!bots.length) return;
  const wishes = await prisma.wish.findMany({ where: { userId } });
  const owned = await prisma.userStamp.findMany({ where: { userId }, select: { stampId: true }, distinct: ['stampId'] });
  const ownedIds = new Set(owned.map((o) => o.stampId));
  const wished = await prisma.stamp.findMany({ where: { id: { in: wishes.map((w) => w.stampId) } } });
  const rarities = Object.keys(LISTING_WEIGHT);

  for (let i = open; i < MIN_BOT_LISTINGS; i++) {
    let stamp = wished.length && rng() < 0.5 ? weightedPick(wished, rng) : null;
    if (!stamp) {
      // Rareté tirée selon les poids de mise en vente, puis un timbre au hasard (de préférence manquant).
      const rarity = weightedPick(rarities.map((r) => ({ rarity: r })), rng).rarity;
      const missingOnly = rng() < 0.8;
      stamp = (await randomMissing(prisma, { rarity }, missingOnly ? ownedIds : new Set(), rng)) ?? (await randomWhere(prisma, {}, rng));
    }
    if (!stamp) return;
    const price = Math.round((marketPrice(stamp) * (0.95 + rng() * 0.3)) / 5) * 5;
    const bot = pick(bots, rng);
    const copy = await prisma.userStamp.create({ data: { userId: bot.id, stampId: stamp.id, isDuplicate: true } });
    await prisma.listing.create({ data: { sellerId: bot.id, userStampId: copy.id, price } });
  }
}

/** Conclut une vente : pièces de l'acheteur vers le vendeur, exemplaire vers l'acheteur. */
export async function settleListing(tx: Tx, listingId: string, buyerId: string) {
  const listing = await tx.listing.findUnique({ where: { id: listingId } });
  if (!listing || listing.status !== 'OPEN') return null;
  const copy = await tx.userStamp.findUnique({ where: { id: listing.userStampId }, include: { stamp: true } });
  if (!copy || copy.userId !== listing.sellerId) {
    await tx.listing.update({ where: { id: listing.id }, data: { status: 'CANCELLED' } });
    return null;
  }
  const [buyer, seller] = await Promise.all([
    tx.user.findUniqueOrThrow({ where: { id: buyerId } }),
    tx.user.findUniqueOrThrow({ where: { id: listing.sellerId } }),
  ]);
  if (!buyer.isBot && buyer.coins < listing.price) return null;

  // Les bots ont une bourse illimitée : on ne débite/crédite que les vrais joueurs.
  if (!buyer.isBot) await tx.user.update({ where: { id: buyer.id }, data: { coins: { decrement: listing.price } } });
  if (!seller.isBot) await tx.user.update({ where: { id: seller.id }, data: { coins: { increment: listing.price } } });
  await tx.listing.update({ where: { id: listing.id }, data: { status: 'SOLD', buyerId, soldAt: new Date() } });
  await transferUserStamp(tx, copy.id, buyerId);
  await logActivity(tx, { userId: buyer.id, kind: 'BUY', stampId: copy.stampId, coins: -listing.price, counterparty: seller.username });
  await logActivity(tx, { userId: seller.id, kind: 'SELL', stampId: copy.stampId, coins: listing.price, counterparty: buyer.username });
  return { stamp: copy.stamp, price: listing.price, buyer, seller };
}

/**
 * Passage des acheteurs bots sur les annonces des joueurs : une annonce au juste prix
 * finit par trouver preneur, une annonce trop chère reste en vitrine.
 */
export async function simulateBotBuyers(rng: Rng = Math.random, now = Date.now()) {
  const listings = await prisma.listing.findMany({
    where: { status: 'OPEN', seller: { isBot: false }, createdAt: { lte: new Date(now - BOT_BROWSE_DELAY_MS) } },
  });
  if (!listings.length) return;
  const bots = await prisma.user.findMany({ where: { isBot: true } });
  if (!bots.length) return;
  for (const l of listings) {
    const copy = await prisma.userStamp.findUnique({ where: { id: l.userStampId }, include: { stamp: true } });
    if (!copy) continue;
    if (rng() < botBuyChance(l.price, marketPrice(copy.stamp))) {
      await prisma.$transaction((tx) => settleListing(tx, l.id, pick(bots, rng).id));
    }
  }
}
