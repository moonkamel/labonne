import { describe, expect, it } from 'vitest';
import { applyColnect, catalogBoosters, colnectIdOf, loadCatalog, relativeRarities, REGIONS, type CatalogStamp } from '../prisma/data/catalog';
import { allStamps } from '../prisma/data';

const catalog = loadCatalog();

describe('catalogue étendu (Wikimedia Commons)', () => {
  it.skipIf(!catalog.stamps.length)('contient des fiches complètes et cohérentes', () => {
    const slugs = new Set(allStamps.map((s) => s.slug));
    const albums = new Set(catalog.albums.map((a) => a.slug));
    for (const s of catalog.stamps) {
      expect(slugs.has(s.slug), `slug en double : ${s.slug}`).toBe(false);
      slugs.add(s.slug);
      expect(albums.has(s.album)).toBe(true);
      expect(Object.keys(REGIONS)).toContain(s.region);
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

  it('les boosters régionaux couvrent toutes les régions du catalogue', () => {
    const covered = new Set(catalogBoosters.flatMap((b) => b.pool.regions));
    for (const s of catalog.stamps.filter((x) => x.region !== 'monde')) expect(covered.has(s.region!)).toBe(true);
  });

  it('classe les cotes estimées en raretés relatives', () => {
    const cotes = Array.from({ length: 1000 }, (_, i) => i + 1);
    const r = relativeRarities(cotes);
    const n = (k: string) => r.filter((x) => x === k).length;
    expect([n('LEGENDARY'), n('EPIC'), n('RARE'), n('UNCOMMON'), n('COMMON')]).toEqual([5, 20, 80, 250, 645]);
    expect(r[999]).toBe('LEGENDARY');
    expect(r[0]).toBe('COMMON');
  });
});

describe('enrichissement Colnect', () => {
  const base = {
    slug: 'hongrie-1900-turul', commons_title: 'File:Stamp of Hungary - 1900 - Colnect 992912 - Turul.jpeg', country_key: 'hongrie',
    country: 'Hongrie', year: 1900, name: 'Turul', face_value: 'non indiquée', issued_on: null, series: null,
    catalog_ref: 'Colnect 992912', themes: ['Histoire'], cote_eur: 3, cote_estimated: true, image_url: 'https://x/y.jpg',
    image_author: 'Magyar Posta', image_license: 'PD', source_url: 'https://x', history: 'h', source: 'Wikimedia Commons', album: 'a',
  } satisfies CatalogStamp;

  it('repère l’identifiant Colnect', () => {
    expect(colnectIdOf(base)).toBe('992912');
    expect(colnectIdOf({ catalog_ref: null, commons_title: 'File:Stamp of Hungary - 1916 - Colnect 248750 - x.jpg' })).toBe('248750');
    expect(colnectIdOf({ catalog_ref: 'CPA 101', commons_title: 'File:USSR.jpg' })).toBeNull();
  });

  it('complète sans écraser les données Commons', () => {
    const s = applyColnect({ ...base, series: 'Turul (Commons)' }, {
      tirage: 12_500_000, printing: 'Typography', printer: 'Imprimerie d’État', catalog_codes: 'Mi:HU 54', face_value: '5 Fillér', series: 'Turul', issued_on: '1900-01-01',
    });
    expect(s).toMatchObject({
      tirage: 12_500_000, printing: 'Typography · imprimeur : Imprimerie d’État', designer: null, catalog_ref: 'Mi:HU 54 · Colnect 992912',
      face_value: '5 Fillér', series: 'Turul (Commons)', issued_on: '1900-01-01', source: "Wikimedia Commons, d'après Colnect",
    });
    expect(applyColnect(base, undefined)).toBe(base);
  });
});
