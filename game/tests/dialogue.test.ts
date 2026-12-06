import { test, expect } from 'vitest';
import { visibleTopics } from '../src/engine/dialogue';
import type { DialogueDef } from '../src/engine/types';
import type { GameState } from '../src/engine/state';

const d: DialogueDef = {
  id: 'x', actor: 'a', greeting: [],
  topics: [
    { id: 'toujours', label: 'A', do: [] },
    { id: 'apres', label: 'B', if: ['porte'], do: [] },
  ],
};
const st = (flags: Record<string, boolean>): GameState => ({ version: 1, scene: 's', pos: null, flags, inventory: [] });

test('visibleTopics hides topics whose condition is false', () => {
  expect(visibleTopics(d, st({})).map((t) => t.id)).toEqual(['toujours']);
  expect(visibleTopics(d, st({ porte: true })).map((t) => t.id)).toEqual(['toujours', 'apres']);
});
