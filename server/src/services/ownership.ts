import type { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

/**
 * Recalcule le drapeau `isDuplicate` pour un (joueur, timbre) :
 * l'exemplaire le plus ancien est l'original, les autres sont des doublons.
 */
export async function normalizeDuplicates(tx: Tx, userId: string, stampId: string) {
  const copies = await tx.userStamp.findMany({ where: { userId, stampId }, orderBy: { obtainedAt: 'asc' } });
  for (const [i, c] of copies.entries()) {
    const dup = i > 0;
    if (c.isDuplicate !== dup) await tx.userStamp.update({ where: { id: c.id }, data: { isDuplicate: dup } });
  }
}

/**
 * Transfère un exemplaire d'un joueur à un autre (date d'obtention remise à maintenant).
 * Les offres et annonces encore ouvertes sur cet exemplaire sont annulées, et le timbre
 * sort de la liste de souhaits du destinataire.
 */
export async function transferUserStamp(tx: Tx, userStampId: string, toUserId: string) {
  const us = await tx.userStamp.findUniqueOrThrow({ where: { id: userStampId } });
  await releaseCopy(tx, us.id);
  await tx.userStamp.update({ where: { id: us.id }, data: { userId: toUserId, obtainedAt: new Date() } });
  await normalizeDuplicates(tx, us.userId, us.stampId);
  await normalizeDuplicates(tx, toUserId, us.stampId);
  await fulfillWish(tx, toUserId, us.stampId);
}

/** Choisit l'exemplaire à céder : un doublon en priorité. */
export async function pickCopyToGive(tx: Tx, userId: string, stampId: string) {
  return tx.userStamp.findFirst({
    where: { userId, stampId },
    orderBy: [{ isDuplicate: 'desc' }, { obtainedAt: 'desc' }],
  });
}

/** Un exemplaire est-il déjà engagé (offre d'échange ou annonce ouverte) ? */
export async function isCopyEngaged(tx: Tx, userStampId: string): Promise<boolean> {
  const [offer, listing] = await Promise.all([
    tx.tradeOffer.findFirst({ where: { offeredUserStampId: userStampId, status: 'OPEN' } }),
    tx.listing.findFirst({ where: { userStampId, status: 'OPEN' } }),
  ]);
  return !!(offer || listing);
}

/** Annule les offres d'échange et annonces encore ouvertes qui portent sur cet exemplaire. */
export async function releaseCopy(tx: Tx, userStampId: string) {
  await tx.tradeOffer.updateMany({ where: { offeredUserStampId: userStampId, status: 'OPEN' }, data: { status: 'CANCELLED' } });
  await tx.listing.updateMany({ where: { userStampId, status: 'OPEN' }, data: { status: 'CANCELLED' } });
}

/** Retire un timbre de la liste de souhaits (une fois obtenu). */
export async function fulfillWish(tx: Tx, userId: string, stampId: string) {
  await tx.wish.deleteMany({ where: { userId, stampId } });
}

export interface ActivityInput {
  userId: string;
  kind: 'BUY' | 'SELL' | 'COUNTER' | 'TRADE';
  stampId: string;
  otherStampId?: string;
  coins?: number;
  counterparty?: string;
}

/** Inscrit une transaction dans le journal d'un joueur (les bots n'ont pas de journal). */
export async function logActivity(tx: Tx, a: ActivityInput) {
  const user = await tx.user.findUnique({ where: { id: a.userId }, select: { isBot: true } });
  if (!user || user.isBot) return;
  await tx.activity.create({ data: { ...a, coins: a.coins ?? 0 } });
}
