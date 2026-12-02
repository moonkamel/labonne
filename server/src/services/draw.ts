import { DROP_RATES, RARITIES, type Rarity, rarityRank } from '../lib/rarity';
import { pick, type Rng } from '../lib/random';

/** Tire une rareté selon les probabilités officielles (60/25/10/4/1 %). */
export function rollRarity(rng: Rng = Math.random): Rarity {
  let r = rng();
  for (const rarity of RARITIES) {
    r -= DROP_RATES[rarity];
    if (r < 0) return rarity;
  }
  return 'COMMON';
}

/**
 * Tire `count` cartes dans `pool`. Si la rareté tirée n'existe pas dans le pool,
 * on se rabat sur la rareté disponible la plus proche (vers le bas d'abord).
 */
export function drawCards<T extends { rarity: string }>(pool: T[], count: number, rng: Rng = Math.random): T[] {
  if (pool.length === 0) throw new Error('Pool de booster vide');
  const byRarity = new Map<number, T[]>();
  for (const s of pool) {
    const k = rarityRank(s.rarity);
    byRarity.set(k, [...(byRarity.get(k) ?? []), s]);
  }
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const target = rarityRank(rollRarity(rng));
    let chosen: T[] | undefined;
    for (let d = 0; d < RARITIES.length && !chosen; d++) {
      chosen = byRarity.get(target - d) ?? byRarity.get(target + d);
    }
    out.push(pick(chosen!, rng));
  }
  return out;
}
