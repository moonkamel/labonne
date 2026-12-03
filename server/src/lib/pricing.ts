import type { Stamp } from '@prisma/client';
import { rarityRank } from './rarity';

/** Prix de base en pièces selon la rareté (Commun → Légendaire). */
export const BASE_PRICE = [40, 90, 200, 450, 1100] as const;

/** Part du prix de marché versée par le comptoir pour un rachat immédiat. */
export const COUNTER_RATE = 0.4;

/** Un bot achète d'office une annonce affichée à au plus ce ratio du prix de marché. */
export const BOT_INSTANT_BUY_RATIO = 0.9;

/** Au-delà de ce ratio, l'annonce est jugée trop chère et aucun bot ne l'achète. */
export const BOT_MAX_BUY_RATIO = 1.3;

const roundTo5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/**
 * Prix de marché d'un timbre en pièces : un prix de base selon la rareté,
 * modulé par la cote réelle (échelle logarithmique, +12 % par facteur 10).
 */
export function marketPrice(stamp: Pick<Stamp, 'rarity' | 'coteEur'>): number {
  const base = BASE_PRICE[rarityRank(stamp.rarity)];
  return roundTo5(base * (1 + 0.12 * Math.log10(1 + Math.max(0, stamp.coteEur))));
}

/** Prix de rachat immédiat par le comptoir (doublons uniquement). */
export function counterPrice(stamp: Pick<Stamp, 'rarity' | 'coteEur'>): number {
  return roundTo5(marketPrice(stamp) * COUNTER_RATE);
}

/**
 * Probabilité qu'un bot achète une annonce de joueur lors d'un passage du marché.
 *  - prix ≤ 90 % du marché : achat immédiat (1) ;
 *  - entre 90 % et 130 % : de plus en plus improbable ;
 *  - au-delà : jamais.
 */
export function botBuyChance(price: number, market: number): number {
  const ratio = price / market;
  if (ratio <= BOT_INSTANT_BUY_RATIO) return 1;
  if (ratio > BOT_MAX_BUY_RATIO) return 0;
  return 0.5 * (1 - (ratio - BOT_INSTANT_BUY_RATIO) / (BOT_MAX_BUY_RATIO - BOT_INSTANT_BUY_RATIO));
}
