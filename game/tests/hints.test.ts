import { describe, test, expect } from 'vitest';
import { nextHint } from '../src/engine/hints';
import type { HintDef } from '../src/engine/types';
import type { GameState } from '../src/engine/state';

const st = (flags: Record<string, boolean> = {}, inventory: string[] = []): GameState =>
  ({ version: 1, scene: 's', pos: null, flags, inventory });
const hints: HintDef[] = [
  { id: 'a', solved: ['code_connu'], texts: ['a1', 'a2', 'a3'] },
  { id: 'b', solved: ['ouvert'], if: ['has:boite'], texts: ['b1', 'b2', 'b3'] },
  { id: 'c', solved: ['fini'], texts: ['c1', 'c2', 'c3'] },
];

describe('aide graduée', () => {
  test('donne le premier niveau de la première piste non résolue', () => {
    expect(nextHint(hints, st(), {})).toEqual({ id: 'a', text: 'a1' });
  });
  test('passe au niveau suivant puis répète le dernier', () => {
    expect(nextHint(hints, st(), { a: 1 })?.text).toBe('a2');
    expect(nextHint(hints, st(), { a: 2 })?.text).toBe('a3');
    expect(nextHint(hints, st(), { a: 5 })?.text).toBe('a3');
  });
  test('ignore une piste résolue', () => {
    expect(nextHint(hints, st({ code_connu: true }), {})?.id).toBe('c');
  });
  test('ignore une piste dont la condition if est fausse', () => {
    expect(nextHint(hints, st({ code_connu: true }), {})?.id).not.toBe('b');
    expect(nextHint(hints, st({ code_connu: true }, ['boite']), {})?.id).toBe('b');
  });
  test('renvoie null quand tout est résolu', () => {
    expect(nextHint(hints, st({ code_connu: true, ouvert: true, fini: true }), {})).toBeNull();
  });
  test('ne modifie pas le compteur', () => {
    const shown = { a: 1 };
    nextHint(hints, st(), shown);
    expect(shown).toEqual({ a: 1 });
  });
});
