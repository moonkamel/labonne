import type { Rarity } from './types';

export const RARITIES: Rarity[] = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'];

export const RARITY_META: Record<Rarity, { label: string; className: string; rank: number }> = {
  COMMON: { label: 'Commun', className: 'bg-common text-white', rank: 0 },
  UNCOMMON: { label: 'Peu commun', className: 'bg-uncommon text-white', rank: 1 },
  RARE: { label: 'Rare', className: 'bg-rare text-white', rank: 2 },
  EPIC: { label: 'Épique', className: 'bg-epic text-white', rank: 3 },
  LEGENDARY: { label: 'Légendaire', className: 'bg-legendary text-ink', rank: 4 },
};

export const formatEur = (n: number) =>
  n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n < 10 ? 2 : 0 });

export const formatInt = (n: number) => n.toLocaleString('fr-FR');

/** Couleur « néon » de chaque rareté (halos, particules, rayons). */
export const RARITY_GLOW: Record<Rarity, string> = {
  COMMON: '#c3c8e6',
  UNCOMMON: '#3ef59b',
  RARE: '#3ba6ff',
  EPIC: '#c15cff',
  LEGENDARY: '#ffc83d',
};
