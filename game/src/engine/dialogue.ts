import type { DialogueDef, DialogueTopic } from './types';
import type { GameState } from './state';
import { evalConds } from './conditions';

export function visibleTopics(d: DialogueDef, s: GameState): DialogueTopic[] {
  return d.topics.filter((t) => evalConds(t.if, s));
}
