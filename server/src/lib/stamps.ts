import type { Stamp } from '@prisma/client';

export type StampDTO = Omit<Stamp, 'themes'> & { themes: string[] };

export function toStampDTO(s: Stamp): StampDTO {
  return { ...s, themes: JSON.parse(s.themes) as string[] };
}

export interface PoolFilter {
  countries?: string[];
  themes?: string[];
  albums?: string[];
  yearMin?: number;
  yearMax?: number;
}

/** Applique le filtre de pool d'un booster à une liste de timbres (avec slug d'album). */
export function matchesPool(s: StampDTO & { albumSlug?: string }, pool: PoolFilter): boolean {
  if (pool.countries?.length && !pool.countries.includes(s.country)) return false;
  if (pool.themes?.length && !s.themes.some((t) => pool.themes!.includes(t))) return false;
  if (pool.albums?.length && (!s.albumSlug || !pool.albums.includes(s.albumSlug))) return false;
  if (pool.yearMin != null && s.year < pool.yearMin) return false;
  if (pool.yearMax != null && s.year > pool.yearMax) return false;
  return true;
}
