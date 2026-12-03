import { describe, expect, it } from 'vitest';
import { catalog, catalogBoosters } from '../prisma/data/catalog';
import { allStamps } from '../prisma/data';
import { computeRarity } from '../src/lib/rarity';

describe('catalogue étendu (Wikimedia Commons)', () => {
  it.skipIf(!catalog.stamps.length)('contient des fiches complètes et cohérentes', () => {
    const slugs = new Set(allStamps.map((s) => s.slug));
    const albums = new Set(catalog.albums.map((a) => a.slug));
    for (const s of catalog.stamps) {
      expect(slugs.has(s.slug), `slug en double : ${s.slug}`).toBe(false);
      slugs.add(s.slug);
      expect(albums.has(s.album)).toBe(true);
      expect(s.image_url).toMatch(/^https:\/\/upload\.wikimedia\.org\//);
      expect(s.source_url).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(s.image_license.length).toBeGreaterThan(0);
      expect(s.cote_estimated).toBe(true);
      expect(s.cote_eur).toBeGreaterThan(0);
      expect(s.history.length).toBeGreaterThanOrEqual(60);
      expect(s.themes.length).toBeGreaterThan(0);
    }
    for (const a of catalog.albums) expect(a.count).toBe(catalog.stamps.filter((s) => s.album === a.slug).length);
  });

  it.skipIf(!catalog.stamps.length)('vise au moins 1 000 timbres avec les 70 édités', () => {
    expect(catalog.stamps.length + allStamps.length).toBeGreaterThanOrEqual(1000);
  });

  it('les boosters régionaux couvrent tous les albums du catalogue', () => {
    const covered = new Set(catalogBoosters.flatMap((b) => b.pool.albums));
    for (const a of catalog.albums.filter((x) => x.slug !== 'cat-france')) expect(covered.has(a.slug)).toBe(true);
  });

  it.skipIf(!catalog.stamps.length)('produit une rareté plausible (cotes estimées)', () => {
    const r = catalog.stamps.map((s) => computeRarity({ coteEur: s.cote_eur, year: s.year }));
    expect(r.filter((x) => x === 'LEGENDARY')).toHaveLength(0);
    expect(r.filter((x) => x === 'COMMON').length).toBeGreaterThan(catalog.stamps.length / 2);
  });
});
