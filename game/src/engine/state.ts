import type { Effect, GameDef, Pt, SceneDef } from './types';

export interface GameState {
  version: 1;
  scene: string;
  pos: Pt | null;
  flags: Record<string, boolean | number>;
  inventory: string[];
}

export function newGame(game: GameDef, scenes: Record<string, SceneDef>): GameState {
  const start = scenes[game.startScene];
  return {
    version: 1,
    scene: game.startScene,
    pos: start ? [start.spawn[0], start.spawn[1]] : null,
    flags: { ...game.initialFlags },
    inventory: [],
  };
}

/** Applies the state-changing effects (set/give/take); returns `s` unchanged for others. */
export function applyStateEffect(e: Effect, s: GameState): GameState {
  if ('set' in e) return { ...s, flags: { ...s.flags, [e.set]: e.value ?? true } };
  if ('give' in e) return s.inventory.includes(e.give) ? s : { ...s, inventory: [...s.inventory, e.give] };
  if ('take' in e) return s.inventory.includes(e.take) ? { ...s, inventory: s.inventory.filter((i) => i !== e.take) } : s;
  return s;
}
