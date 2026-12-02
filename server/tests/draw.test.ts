import { describe, expect, it } from 'vitest';
import { drawCards, rollRarity } from '../src/services/draw';
import { DROP_RATES, RARITIES } from '../src/lib/rarity';
import { seededRng } from '../src/lib/random';

describe('tirage pondéré', () => {
  it('respecte les probabilités 60/25/10/4/1 %', () => {
    const rng = seededRng(42);
    const N = 200_000;
    const counts = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<string, number>;
    for (let i = 0; i < N; i++) counts[rollRarity(rng)]++;
    for (const r of RARITIES) expect(counts[r] / N).toBeCloseTo(DROP_RATES[r], 2);
  });

  it('tire le bon nombre de cartes et se rabat sur une rareté disponible', () => {
    const pool = [
      { id: 'a', rarity: 'COMMON' },
      { id: 'b', rarity: 'RARE' },
    ];
    const cards = drawCards(pool, 500, seededRng(7));
    expect(cards).toHaveLength(500);
    expect(new Set(cards.map((c) => c.id))).toEqual(new Set(['a', 'b']));
  });

  it('refuse un pool vide', () => {
    expect(() => drawCards([], 5)).toThrow();
  });
});
