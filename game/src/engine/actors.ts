import type { ActorDef, DialogueDef, Effect } from './types';
import type { GameState } from './state';
import { evalConds } from './conditions';

/** Frame of an idle loop at time `t` (ms); ping-pong plays 0..n-1..1 without repeating the ends. */
export function idleFrame(t: number, frames: number, fps: number, pingpong: boolean): number {
  if (frames <= 1) return 0;
  const step = Math.floor((Math.max(0, t) * fps) / 1000);
  if (!pingpong) return step % frames;
  const period = 2 * frames - 2;
  const k = step % period;
  return k < frames ? k : period - k;
}

/**
 * Actors that stop their idle loop while `effects` play: the actor whose hotspot was
 * used, the actor of any dialogue started, and anyone who speaks.
 */
export function involvedActors(
  effects: Effect[], hotspotId: string | null, sceneActors: string[], dialogues: Record<string, DialogueDef>,
): string[] {
  const out = new Set<string>();
  if (hotspotId && sceneActors.includes(hotspotId)) out.add(hotspotId);
  for (const e of effects) {
    if ('dialogue' in e && dialogues[e.dialogue] && sceneActors.includes(dialogues[e.dialogue].actor)) out.add(dialogues[e.dialogue].actor);
    if ('say' in e && e.by && sceneActors.includes(e.by)) out.add(e.by);
  }
  return [...out];
}

/** Where an actor stands for the current state: first alternative whose conditions hold, else its default. */
export function actorPlacement(a: ActorDef, state: GameState): { x: number; y: number } {
  const alt = (a.alt ?? []).find((p) => evalConds(p.if, state));
  return alt ? { x: alt.x, y: alt.y } : { x: a.x, y: a.y };
}

/** Actors present for the current state. */
export function visibleActors(actors: ActorDef[], state: GameState): ActorDef[] {
  return actors.filter((a) => evalConds(a.if, state));
}
