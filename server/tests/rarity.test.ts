import { describe, expect, it } from 'vitest';
import { computeRarity, rarityRank } from '../src/lib/rarity';

describe('computeRarity', () => {
  it('classe selon la cote (échelle logarithmique)', () => {
    expect(computeRarity({ coteEur: 0.5, tirage: 1e9, year: 1950 })).toBe('COMMON');
    expect(computeRarity({ coteEur: 25, tirage: 1e7, year: 1950 })).toBe('UNCOMMON');
    expect(computeRarity({ coteEur: 300, tirage: 1e6, year: 1950 })).toBe('RARE');
    expect(computeRarity({ coteEur: 2000, tirage: 1e6, year: 1950 })).toBe('EPIC');
    expect(computeRarity({ coteEur: 50_000, tirage: 1e6, year: 1950 })).toBe('LEGENDARY');
  });

  it('valorise les faibles tirages et les émissions anciennes', () => {
    expect(computeRarity({ coteEur: 150, tirage: 5_000_000, year: 1950 })).toBe('RARE');
    expect(computeRarity({ coteEur: 150, tirage: 5_000, year: 1950 })).toBe('EPIC');
    expect(computeRarity({ coteEur: 90, tirage: 5_000_000, year: 1950 })).toBe('UNCOMMON');
    expect(computeRarity({ coteEur: 90, tirage: 5_000_000, year: 1849 })).toBe('RARE');
  });

  it('ordonne les raretés', () => {
    expect(rarityRank('COMMON')).toBeLessThan(rarityRank('LEGENDARY'));
    expect(() => rarityRank('MYTHIC')).toThrow();
  });
});
