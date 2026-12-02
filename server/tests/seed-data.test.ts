import { describe, expect, it } from 'vitest';
import { allStamps, albums } from '../prisma/data';
import { computeRarity, RARITIES } from '../src/lib/rarity';
import { renderStampSvg } from '../src/services/art';

const words = (s: string) => s.trim().split(/\s+/).length;

describe('données de seed', () => {
  it('contient au moins 60 timbres répartis comme demandé', () => {
    expect(allStamps.length).toBeGreaterThanOrEqual(60);
    const byAlbum = (a: string) => allStamps.filter((s) => s.album === a).length;
    expect(byAlbum('classiques-francais')).toBeGreaterThanOrEqual(20);
    expect(byAlbum('colonies')).toBeGreaterThanOrEqual(15);
    expect(byAlbum('monaco')).toBeGreaterThanOrEqual(10);
    expect(byAlbum('europe') + byAlbum('ameriques')).toBeGreaterThanOrEqual(15);
    expect(byAlbum('themes')).toBeGreaterThan(0);
    expect(albums).toHaveLength(6);
  });

  it('chaque timbre a une fiche historique de 80 à 200 mots et une source', () => {
    for (const s of allStamps) {
      expect(words(s.history), s.slug).toBeGreaterThanOrEqual(80);
      expect(words(s.history), s.slug).toBeLessThanOrEqual(200);
      expect(s.source.length, s.slug).toBeGreaterThan(5);
    }
  });

  it('a des slugs uniques et toutes les raretés représentées', () => {
    expect(new Set(allStamps.map((s) => s.slug)).size).toBe(allStamps.length);
    const rarities = new Set(allStamps.map((s) => computeRarity(s)));
    for (const r of RARITIES) expect(rarities.has(r)).toBe(true);
  });

  it('génère une vignette SVG valide', () => {
    const s = allStamps[0];
    const svg = renderStampSvg({ ...s, themes: JSON.stringify(s.themes), rarity: 'RARE' });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain(s.faceValue);
  });
});
