import { describe, test, expect } from 'vitest';
import type { GameDef, SceneDef } from '../src/engine/types';
import { newGame, applyStateEffect, type GameState } from '../src/engine/state';
import { evalCond, evalConds, pickReaction } from '../src/engine/conditions';
import { saveGame, loadGame, clearSave } from '../src/engine/save';

class MemStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}
const mem = () => new MemStorage() as unknown as Storage;

const s0: GameState = { version: 1, scene: 'a', pos: [1, 2], flags: { porte: false, n: 2 }, inventory: ['jeton'] };

describe('conditions', () => {
  test('flags and negation', () => {
    expect(evalCond('!porte', s0)).toBe(true);
    expect(evalCond('porte', s0)).toBe(false);
    expect(evalCond('inconnu', s0)).toBe(false);
    expect(evalCond('n', s0)).toBe(true);
  });
  test('numeric value', () => {
    expect(evalCond('n==2', s0)).toBe(true);
    expect(evalCond('n==1', s0)).toBe(false);
    expect(evalCond('!n==1', s0)).toBe(true);
    expect(evalCond('inconnu==0', s0)).toBe(true); // absent counts as 0
    expect(evalCond('porte==0', s0)).toBe(true); // false counts as 0
  });
  test('inventory', () => {
    expect(evalCond('has:jeton', s0)).toBe(true);
    expect(evalCond('!has:jeton', s0)).toBe(false);
    expect(evalCond('has:outil', s0)).toBe(false);
  });
  test('evalConds empty is true', () => {
    expect(evalConds(undefined, s0)).toBe(true);
    expect(evalConds([], s0)).toBe(true);
    expect(evalConds(['has:jeton', 'porte'], s0)).toBe(false);
  });
  test('pickReaction picks first matching, null when none', () => {
    const a = { if: ['porte'], do: [{ say: 'a' }] };
    const b = { if: ['has:jeton'], do: [{ say: 'b' }] };
    const c = { do: [{ say: 'c' }] };
    expect(pickReaction([a, b, c], s0)).toBe(b);
    expect(pickReaction([a], s0)).toBeNull();
    expect(pickReaction(undefined, s0)).toBeNull();
  });
});

describe('effects', () => {
  test('give does not duplicate', () => {
    const s = applyStateEffect({ give: 'jeton' }, s0);
    expect(s.inventory).toEqual(['jeton']);
    expect(applyStateEffect({ give: 'outil' }, s0).inventory).toEqual(['jeton', 'outil']);
  });
  test('take missing item is a no-op', () => {
    expect(applyStateEffect({ take: 'outil' }, s0).inventory).toEqual(['jeton']);
    expect(applyStateEffect({ take: 'jeton' }, s0).inventory).toEqual([]);
  });
  test('set defaults to true and is immutable', () => {
    const s = applyStateEffect({ set: 'porte' }, s0);
    expect(s.flags.porte).toBe(true);
    expect(s0.flags.porte).toBe(false);
    expect(applyStateEffect({ set: 'n', value: 5 }, s0).flags.n).toBe(5);
  });
  test('other effects leave state unchanged', () => {
    expect(applyStateEffect({ say: 'x' }, s0)).toBe(s0);
  });
});

describe('newGame', () => {
  test('starts at spawn of start scene with initial flags', () => {
    const game = { startScene: 'a', initialFlags: { x: false } } as unknown as GameDef;
    const scenes = { a: { spawn: [10, 20] } as unknown as SceneDef };
    expect(newGame(game, scenes)).toEqual({ version: 1, scene: 'a', pos: [10, 20], flags: { x: false }, inventory: [] });
  });
});

describe('save', () => {
  test('round trip', () => {
    const st = mem();
    saveGame(s0, st);
    expect(loadGame(st)).toEqual(s0);
    clearSave(st);
    expect(loadGame(st)).toBeNull();
  });
  test('invalid saves return null', () => {
    const st = mem();
    st.setItem('lepuits-save-v1', '{oops');
    expect(loadGame(st)).toBeNull();
    st.setItem('lepuits-save-v1', JSON.stringify({ ...s0, version: 0 }));
    expect(loadGame(st)).toBeNull();
    const { inventory, ...noInv } = s0;
    st.setItem('lepuits-save-v1', JSON.stringify(noInv));
    expect(loadGame(st)).toBeNull();
  });
});
