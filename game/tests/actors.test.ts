import { describe, test, expect } from 'vitest';
import { idleFrame, involvedActors, visibleActors } from '../src/engine/actors';
import { content } from '../src/content';

describe('idle loop', () => {
  test('loops through the frames at the given rate', () => {
    expect(idleFrame(0, 6, 5, false)).toBe(0);
    expect(idleFrame(199, 6, 5, false)).toBe(0);
    expect(idleFrame(200, 6, 5, false)).toBe(1);
    expect(idleFrame(1000, 6, 5, false)).toBe(5);
    expect(idleFrame(1200, 6, 5, false)).toBe(0);
  });

  test('ping-pong goes back without repeating the ends', () => {
    // 0 1 2 3 2 1 | 0 ...
    const seq = Array.from({ length: 7 }, (_, i) => idleFrame(i * 100, 4, 10, true));
    expect(seq).toEqual([0, 1, 2, 3, 2, 1, 0]);
  });
});

describe('involved actors', () => {
  const ids = ['gorrh', 'guetteur'];
  test('the actor whose hotspot is used is involved', () => {
    expect(involvedActors([{ say: 'Bonsoir.' }], 'gorrh', ids, content.dialogues)).toEqual(['gorrh']);
  });
  test('a dialogue involves its actor, a line involves its speaker', () => {
    expect(involvedActors([{ dialogue: 'gorrh' }, { say: '...', by: 'guetteur' }], 'table', ids, content.dialogues).sort())
      .toEqual(['gorrh', 'guetteur']);
  });
  test('nobody is involved by the hero speaking about the room', () => {
    expect(involvedActors([{ say: 'Rien.' }, { say: 'Hm.', by: 'player' }], 'table', ids, content.dialogues)).toEqual([]);
  });
});

import { actorPlacement } from '../src/engine/actors';
import type { ActorDef } from '../src/engine/types';
import { newGame } from '../src/engine/state';

describe('actor placement', () => {
  const a: ActorDef = {
    id: 'x', name: 'X', color: '#000000', textColor: '#ffffff', x: 10, y: 20, w: 5, h: 50,
    alt: [{ if: ['parti'], x: 100, y: 120 }],
  };
  const base = newGame(content.game, content.scenes);
  test('uses the default position when no alternative matches', () => {
    expect(actorPlacement(a, base)).toEqual({ x: 10, y: 20 });
  });
  test('uses the first alternative whose conditions hold', () => {
    expect(actorPlacement(a, { ...base, flags: { ...base.flags, parti: true } })).toEqual({ x: 100, y: 120 });
  });
});

describe('présence des acteurs', () => {
  test('un acteur avec une condition disparaît quand elle tombe', () => {
    const actors = content.scenes.cantina.actors;
    const st = (flags: Record<string, boolean>) => ({ version: 1 as const, scene: 'cantina', pos: null, flags, inventory: [] });
    expect(visibleActors(actors, st({})).map((a) => a.id)).toContain('nessa');
    expect(visibleActors(actors, st({ boite_ouverte: true })).map((a) => a.id)).not.toContain('nessa');
    expect(visibleActors(actors, st({ boite_ouverte: true })).map((a) => a.id)).toContain('gorrh');
  });
});
