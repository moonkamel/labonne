import type { Effect, GameContent, HotspotDef, Reaction, SceneDef } from './types';
import type { GameState } from './state';
import { evalConds, pickReaction } from './conditions';

function play(rs: Reaction[] | undefined, s: GameState, fallback: string): Effect[] {
  const r = pickReaction(rs, s);
  return r ? r.do : [{ say: fallback }];
}

export function resolveHotspot(verb: 'look' | 'use', h: HotspotDef, s: GameState, c: GameContent): Effect[] {
  return play(h[verb], s, c.game.texts.cantDo);
}

export function resolveItemOnHotspot(item: string, h: HotspotDef, s: GameState, c: GameContent): Effect[] {
  return play(h.useItem?.[item], s, c.game.texts.cantDo);
}

export function resolveItemOnItem(a: string, b: string, _s: GameState, c: GameContent): Effect[] {
  const combo = a === b ? undefined : c.combos.find((k) => (k.a === a && k.b === b) || (k.a === b && k.b === a));
  return combo ? combo.do : [{ say: c.game.texts.cantCombine }];
}

export function resolveLookItem(item: string, s: GameState, c: GameContent): Effect[] {
  return play(c.items.find((i) => i.id === item)?.look, s, c.game.texts.cantDo);
}

export function visibleHotspots(scene: SceneDef, s: GameState): HotspotDef[] {
  return scene.hotspots.filter((h) => evalConds(h.if, s));
}
