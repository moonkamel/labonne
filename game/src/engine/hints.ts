import type { HintDef } from './types';
import type { GameState } from './state';
import { evalConds } from './conditions';

/**
 * Next hint text: the first applicable (`if`) and unsolved thread, at the level given by `shown[id]`
 * (texts already given; the last one repeats). Pure: the caller counts what was shown.
 */
export function nextHint(hints: HintDef[], state: GameState, shown: Record<string, number>): { id: string; text: string } | null {
  for (const h of hints) {
    if (!evalConds(h.if, state)) continue;
    if (h.solved.length && evalConds(h.solved, state)) continue;
    const level = Math.min(shown[h.id] ?? 0, h.texts.length - 1);
    return { id: h.id, text: h.texts[level] };
  }
  return null;
}
