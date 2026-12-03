import { describe, expect, it } from 'vitest';
import { botBuyChance, counterPrice, marketPrice } from '../src/lib/pricing';

describe('prix de la Bourse', () => {
  it('croît avec la rareté et avec la cote', () => {
    const common = marketPrice({ rarity: 'COMMON', coteEur: 1 });
    const rare = marketPrice({ rarity: 'RARE', coteEur: 1 });
    const legendary = marketPrice({ rarity: 'LEGENDARY', coteEur: 1 });
    expect(common).toBeLessThan(rare);
    expect(rare).toBeLessThan(legendary);
    expect(marketPrice({ rarity: 'RARE', coteEur: 10_000 })).toBeGreaterThan(rare);
  });

  it('arrondit à 5 pièces et le comptoir paie moins que le marché', () => {
    for (const coteEur of [0, 3, 120, 9_000_000]) {
      const m = marketPrice({ rarity: 'EPIC', coteEur });
      expect(m % 5).toBe(0);
      expect(counterPrice({ rarity: 'EPIC', coteEur })).toBeLessThan(m);
    }
  });

  it('les bots achètent les bonnes affaires, boudent les prix excessifs', () => {
    expect(botBuyChance(80, 100)).toBe(1);
    expect(botBuyChance(110, 100)).toBeGreaterThan(0);
    expect(botBuyChance(110, 100)).toBeLessThan(0.5);
    expect(botBuyChance(140, 100)).toBe(0);
  });
});
