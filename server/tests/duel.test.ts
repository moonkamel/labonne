import { describe, expect, it } from 'vitest';
import { resolveDuel } from '../src/services/duel';

describe('resolveDuel', () => {
  it('la cote la plus élevée gagne', () => {
    expect(resolveDuel({ coteEur: 100, rarity: 'COMMON', year: 1900 }, { coteEur: 50, rarity: 'LEGENDARY', year: 1840 })).toEqual({ winner: 'A', reason: 'COTE' });
  });
  it('à cote égale, la rareté tranche', () => {
    expect(resolveDuel({ coteEur: 10, rarity: 'COMMON', year: 1850 }, { coteEur: 10, rarity: 'RARE', year: 1950 })).toEqual({ winner: 'B', reason: 'RARITY' });
  });
  it('puis l’année la plus ancienne', () => {
    expect(resolveDuel({ coteEur: 10, rarity: 'RARE', year: 1849 }, { coteEur: 10, rarity: 'RARE', year: 1900 })).toEqual({ winner: 'A', reason: 'YEAR' });
  });
  it('sinon match nul', () => {
    expect(resolveDuel({ coteEur: 10, rarity: 'RARE', year: 1849 }, { coteEur: 10, rarity: 'RARE', year: 1849 }).winner).toBe('DRAW');
  });
});
