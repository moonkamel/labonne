import { rarityRank } from '../lib/rarity';

export interface DuelCard {
  coteEur: number;
  rarity: string;
  year: number;
}

export type DuelOutcome = { winner: 'A' | 'B' | 'DRAW'; reason: 'COTE' | 'RARITY' | 'YEAR' | 'IDENTICAL' };

/**
 * Règles du duel : la cote la plus élevée gagne ; en cas d'égalité la rareté
 * tranche, puis l'année la plus ancienne.
 */
export function resolveDuel(a: DuelCard, b: DuelCard): DuelOutcome {
  if (a.coteEur !== b.coteEur) return { winner: a.coteEur > b.coteEur ? 'A' : 'B', reason: 'COTE' };
  const ra = rarityRank(a.rarity);
  const rb = rarityRank(b.rarity);
  if (ra !== rb) return { winner: ra > rb ? 'A' : 'B', reason: 'RARITY' };
  if (a.year !== b.year) return { winner: a.year < b.year ? 'A' : 'B', reason: 'YEAR' };
  return { winner: 'DRAW', reason: 'IDENTICAL' };
}

export const DUEL_REWARDS = { WIN: 60, DRAW: 20, LOSS: 5 } as const;
