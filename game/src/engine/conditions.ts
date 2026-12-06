import type { Cond, Reaction } from './types';
import type { GameState } from './state';

/** "name==3": the flag's numeric value (absent or false = 0, true = 1). */
const NUMERIC = /^([\w-]+)==(-?\d+)$/;

/** Flag named by a condition body ("x", "x==2"), or null for an inventory test. */
export function condFlag(body: string): string | null {
  if (body.startsWith('has:')) return null;
  return NUMERIC.exec(body)?.[1] ?? body;
}

export function evalCond(c: Cond, s: GameState): boolean {
  const neg = c.startsWith('!');
  const body = neg ? c.slice(1) : c;
  const num = NUMERIC.exec(body);
  const v = body.startsWith('has:') ? s.inventory.includes(body.slice(4))
    : num ? Number(s.flags[num[1]] ?? 0) === Number(num[2])
    : Boolean(s.flags[body]);
  return neg ? !v : v;
}

export function evalConds(cs: Cond[] | undefined, s: GameState): boolean {
  return (cs ?? []).every((c) => evalCond(c, s));
}

export function pickReaction(rs: Reaction[] | undefined, s: GameState): Reaction | null {
  return (rs ?? []).find((r) => evalConds(r.if, s)) ?? null;
}
