export const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Probabilités de tirage par carte dans un booster. */
export const DROP_RATES: Record<Rarity, number> = {
  COMMON: 0.6,
  UNCOMMON: 0.25,
  RARE: 0.1,
  EPIC: 0.04,
  LEGENDARY: 0.01,
};

export const RARITY_LABELS: Record<Rarity, string> = {
  COMMON: 'Commun',
  UNCOMMON: 'Peu commun',
  RARE: 'Rare',
  EPIC: 'Épique',
  LEGENDARY: 'Légendaire',
};

export function rarityRank(r: string): number {
  const i = RARITIES.indexOf(r as Rarity);
  if (i < 0) throw new Error(`Rareté inconnue : ${r}`);
  return i;
}

/**
 * Score de rareté objectif, calculé à partir des données réelles du catalogue :
 *  - la cote (échelle logarithmique : chaque ×10 ajoute 1 point),
 *  - le tirage (bonus si moins de 100 000, puis moins de 10 000 exemplaires),
 *  - l'ancienneté (bonus léger pour les émissions antérieures à 1870).
 */
export function rarityScore(input: { coteEur: number; tirage?: number | null; year: number }): number {
  const cote = Math.max(input.coteEur, 0.01);
  let score = Math.log10(cote);
  if (input.tirage != null) {
    if (input.tirage < 10_000) score += 1;
    else if (input.tirage < 100_000) score += 0.5;
  }
  if (input.year < 1870) score += 0.25;
  return score;
}

/** Seuils : <1 Commun (≈ cote < 10 €), <2 Peu commun, <3 Rare, <4 Épique, ≥4 Légendaire. */
export function computeRarity(input: { coteEur: number; tirage?: number | null; year: number }): Rarity {
  const s = rarityScore(input);
  if (s >= 4) return 'LEGENDARY';
  if (s >= 3) return 'EPIC';
  if (s >= 2) return 'RARE';
  if (s >= 1) return 'UNCOMMON';
  return 'COMMON';
}
