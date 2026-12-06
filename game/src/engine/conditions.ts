import type { Cond, Reaction } from './types';
import type { GameState } from './state';

export function evalCond(c: Cond, s: GameState): boolean {
  const neg = c.startsWith('!');
  const body = neg ? c.slice(1) : c;
  const v = body.startsWith('has:') ? s.inventory.includes(body.slice(4)) : Boolean(s.flags[body]);
  return neg ? !v : v;
}

export function evalConds(cs: Cond[] | undefined, s: GameState): boolean {
  return (cs ?? []).every((c) => evalCond(c, s));
}

export function pickReaction(rs: Reaction[] | undefined, s: GameState): Reaction | null {
  return (rs ?? []).find((r) => evalConds(r.if, s)) ?? null;
}
