import { describe, expect, it } from 'vitest';
import { facets, filterStamps } from './filters';
import type { Stamp } from './types';

const base = { number: 1, designer: null, printing: null, tirage: null, imageUrl: '', faceValue: '', color: '#000', history: '', source: '', funFact: null };
const stamps: Stamp[] = [
  { ...base, id: '1', slug: 'a', name: 'Cérès 1849', country: 'France', year: 1849, coteEur: 60, rarity: 'RARE', themes: ['Allégories'], album: { slug: 'classiques-francais', name: 'Classiques français' } },
  { ...base, id: '2', slug: 'b', name: 'Penny Black', country: 'Grande-Bretagne', year: 1840, coteEur: 350, rarity: 'RARE', themes: ['Personnages'], album: { slug: 'europe', name: 'Europe' } },
  { ...base, id: '3', slug: 'c', name: 'Madagascar Zébu', country: 'Madagascar', year: 1908, coteEur: 1.5, rarity: 'COMMON', themes: ['Nature', 'Faune'], album: { slug: 'colonies', name: 'Colonies' } },
];

describe('filterStamps', () => {
  it('filtre par pays, thème, rareté et album', () => {
    expect(filterStamps(stamps, { country: 'France' }).map((s) => s.id)).toEqual(['1']);
    expect(filterStamps(stamps, { theme: 'Faune' }).map((s) => s.id)).toEqual(['3']);
    expect(filterStamps(stamps, { rarity: 'RARE' })).toHaveLength(2);
    expect(filterStamps(stamps, { album: 'europe' }).map((s) => s.id)).toEqual(['2']);
    expect(filterStamps(stamps, {})).toHaveLength(3);
  });
  it('recherche sans tenir compte des accents', () => {
    expect(filterStamps(stamps, { search: 'ceres' }).map((s) => s.id)).toEqual(['1']);
    expect(filterStamps(stamps, { search: 'ZEBU' }).map((s) => s.id)).toEqual(['3']);
  });
});

describe('facets', () => {
  it('liste les valeurs distinctes', () => {
    const f = facets(stamps);
    expect(f.countries).toEqual(['France', 'Grande-Bretagne', 'Madagascar']);
    expect(f.themes).toContain('Faune');
    expect(f.albums).toHaveLength(3);
  });
});
