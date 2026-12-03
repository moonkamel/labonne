import type { Prisma, PrismaClient, Stamp } from '@prisma/client';
import { DROP_RATES, RARITIES, type Rarity, rarityRank } from '../lib/rarity';
import { pick, type Rng } from '../lib/random';

/** Tire une rareté selon les probabilités officielles (60/25/10/4/1 %). */
export function rollRarity(rng: Rng = Math.random): Rarity {
  let r = rng();
  for (const rarity of RARITIES) {
    r -= DROP_RATES[rarity];
    if (r < 0) return rarity;
  }
  return 'COMMON';
}

/**
 * Tire `count` cartes dans `pool`. Si la rareté tirée n'existe pas dans le pool,
 * on se rabat sur la rareté disponible la plus proche (vers le bas d'abord).
 */
export function drawCards<T extends { rarity: string }>(pool: T[], count: number, rng: Rng = Math.random): T[] {
  if (pool.length === 0) throw new Error('Pool de booster vide');
  const byRarity = new Map<number, T[]>();
  for (const s of pool) {
    const k = rarityRank(s.rarity);
    byRarity.set(k, [...(byRarity.get(k) ?? []), s]);
  }
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const target = rarityRank(rollRarity(rng));
    let chosen: T[] | undefined;
    for (let d = 0; d < RARITIES.length && !chosen; d++) {
      chosen = byRarity.get(target - d) ?? byRarity.get(target + d);
    }
    out.push(pick(chosen!, rng));
  }
  return out;
}

type Db = Pick<PrismaClient, 'stamp'> | Pick<Prisma.TransactionClient, 'stamp'>;

/**
 * Le timbre au rang `skip` : on saute d'abord sur les seuls identifiants (index couvrant,
 * quelques ms même à 100 000 lignes), puis on charge la fiche choisie.
 */
async function pickAt(db: Db, where: Prisma.StampWhereInput, skip: number): Promise<Stamp | null> {
  const [hit] = await db.stamp.findMany({ where, select: { id: true }, skip, take: 1 });
  return hit ? db.stamp.findUnique({ where: { id: hit.id } }) : null;
}

/** Nombre de timbres par rareté dans un pool (requête SQL). */
export async function rarityCounts(db: Db, where: Prisma.StampWhereInput): Promise<Map<number, number>> {
  const groups = await db.stamp.groupBy({ by: ['rarity'], where, _count: { _all: true } });
  return new Map(groups.filter((g) => g._count._all > 0).map((g) => [rarityRank(g.rarity), g._count._all]));
}

/** Un timbre au hasard parmi ceux d'une rareté donnée. */
export async function randomStamp(db: Db, where: Prisma.StampWhereInput, rarity: string, n: number, rng: Rng): Promise<Stamp> {
  const skip = Math.min(n - 1, Math.floor(rng() * n));
  const s = await pickAt(db, { AND: [where, { rarity }] }, skip);
  if (!s) throw new Error('Tirage impossible');
  return s;
}

/**
 * Même règle que drawCards, mais directement en base : on tire une rareté, on se rabat
 * sur la plus proche disponible, puis on prend un timbre au hasard (OFFSET aléatoire).
 */
export async function drawFromDb(db: Db, where: Prisma.StampWhereInput, count: number, rng: Rng = Math.random): Promise<Stamp[]> {
  const counts = await rarityCounts(db, where);
  if (counts.size === 0) throw new Error('Pool de booster vide');
  const out: Stamp[] = [];
  for (let i = 0; i < count; i++) {
    const target = rarityRank(rollRarity(rng));
    let k: number | undefined;
    for (let d = 0; d < RARITIES.length && k === undefined; d++) {
      if (counts.has(target - d)) k = target - d;
      else if (counts.has(target + d)) k = target + d;
    }
    out.push(await randomStamp(db, where, RARITIES[k!], counts.get(k!)!, rng));
  }
  return out;
}

/** Un timbre au hasard satisfaisant `where` (null si aucun). */
export async function randomWhere(db: Db, where: Prisma.StampWhereInput, rng: Rng = Math.random): Promise<Stamp | null> {
  const n = await db.stamp.count({ where });
  if (!n) return null;
  return pickAt(db, where, Math.min(n - 1, Math.floor(rng() * n)));
}

/**
 * Un timbre au hasard que le joueur ne possède pas : on tire dans tout le pool et on
 * recommence si besoin (bien plus rapide qu'un NOT EXISTS sur 100 000 timbres).
 */
export async function randomMissing(db: Db, where: Prisma.StampWhereInput, ownedIds: Set<string>, rng: Rng = Math.random, tries = 8): Promise<Stamp | null> {
  const n = await db.stamp.count({ where });
  if (!n) return null;
  let last: Stamp | null = null;
  for (let i = 0; i < tries; i++) {
    last = await pickAt(db, where, Math.min(n - 1, Math.floor(rng() * n)));
    if (last && !ownedIds.has(last.id)) return last;
  }
  return last;
}
