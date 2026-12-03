import type { Rarity, Stamp } from './types';

export interface StampFilters {
  country?: string;
  theme?: string;
  rarity?: Rarity | '';
  album?: string;
  region?: string;
  search?: string;
}

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filterStamps<T extends Stamp>(stamps: T[], f: StampFilters): T[] {
  const q = f.search ? norm(f.search) : '';
  return stamps.filter(
    (s) =>
      (!f.country || s.country === f.country) &&
      (!f.theme || s.themes.includes(f.theme)) &&
      (!f.rarity || s.rarity === f.rarity) &&
      (!f.album || s.album?.slug === f.album) &&
      (!f.region || s.region === f.region) &&
      (!q || norm(`${s.name} ${s.country} ${s.designer ?? ''}`).includes(q)),
  );
}

export function facets(stamps: Stamp[]) {
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, 'fr'));
  return {
    countries: uniq(stamps.map((s) => s.country)),
    themes: uniq(stamps.flatMap((s) => s.themes)),
    albums: [...new Map(stamps.filter((s) => s.album).map((s) => [s.album!.slug, s.album!])).values()],
  };
}
