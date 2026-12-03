import type { Prisma, Stamp } from '@prisma/client';

export type StampDTO = Omit<Stamp, 'themes'> & { themes: string[] };

export function toStampDTO(s: Stamp): StampDTO {
  return { ...s, themes: JSON.parse(s.themes) as string[] };
}

export interface PoolFilter {
  countries?: string[];
  themes?: string[];
  albums?: string[];
  regions?: string[];
  yearMin?: number;
  yearMax?: number;
}

/** Applique le filtre de pool d'un booster à une liste de timbres (avec slug d'album). */
export function matchesPool(s: StampDTO & { albumSlug?: string }, pool: PoolFilter): boolean {
  if (pool.countries?.length && !pool.countries.includes(s.country)) return false;
  if (pool.themes?.length && !s.themes.some((t) => pool.themes!.includes(t))) return false;
  if (pool.regions?.length && !pool.regions.includes((s as { region?: string }).region ?? '')) return false;
  if (pool.albums?.length && (!s.albumSlug || !pool.albums.includes(s.albumSlug))) return false;
  if (pool.yearMin != null && s.year < pool.yearMin) return false;
  if (pool.yearMax != null && s.year > pool.yearMax) return false;
  return true;
}

/** Même filtre, traduit en requête SQL (catalogue de 100 000 timbres : on ne charge plus tout en mémoire). */
export function poolWhere(pool: PoolFilter): Prisma.StampWhereInput {
  const and: Prisma.StampWhereInput[] = [];
  if (pool.countries?.length) and.push({ country: { in: pool.countries } });
  if (pool.regions?.length) and.push({ region: { in: pool.regions } });
  if (pool.albums?.length) and.push({ album: { slug: { in: pool.albums } } });
  if (pool.yearMin != null) and.push({ year: { gte: pool.yearMin } });
  if (pool.yearMax != null) and.push({ year: { lte: pool.yearMax } });
  if (pool.themes?.length) and.push({ OR: pool.themes.map((t) => ({ themes: { contains: JSON.stringify(t) } })) });
  return and.length ? { AND: and } : {};
}
