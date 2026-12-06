import { describe, test, expect } from 'vitest';
import { content } from '../src/content';
import { newGame, applyStateEffect, type GameState } from '../src/engine/state';
import { resolveHotspot, resolveItemOnHotspot } from '../src/engine/interactions';
import type { Effect } from '../src/engine/types';
import { pickReaction } from '../src/engine/conditions';
import { nextHint } from '../src/engine/hints';

/** Applique les effets ; `goto` (géré par la scène Phaser en jeu) change la scène courante. */
const apply = (s: GameState, effects: Effect[]) =>
  effects.reduce((acc, e) => ('goto' in e ? { ...acc, scene: e.goto } : applyStateEffect(e, acc)), s);
const hs = (scene: string, id: string) => {
  const h = content.scenes[scene].hotspots.find((x) => x.id === id);
  if (!h) throw new Error(`hotspot ${scene}.${id}`);
  return h;
};
const use = (s: GameState, scene: string, id: string) => apply(s, resolveHotspot('use', hs(scene, id), s, content));
const give = (s: GameState, item: string, scene: string, id: string) => apply(s, resolveItemOnHotspot(item, hs(scene, id), s, content));
const topic = (d: string, t: string) => content.dialogues[d].topics.find((k) => k.id === t)!.do;
/** End of chapter 1: the box is open, Ilan walks onto the dock. */
const dock = (): GameState => {
  const s0 = newGame(content.game, content.scenes);
  const s = { ...s0, scene: 'quai', flags: { ...s0.flags, intro_vue: true, boite_ouverte: true }, inventory: ['outil', 'oiseau_demonte', 'photo_lina', 'ticket'] };
  return apply(s, pickReaction(content.scenes.quai.onEnter, s)?.do ?? []);
};
const turnTo = (s: GameState, ring: number, value: number) => {
  for (let i = 0; i < 6 && s.flags[`bague${ring}`] !== value; i++) s = use(s, 'cadenas', `bague${ring}`);
  expect(s.flags[`bague${ring}`]).toBe(value);
  return s;
};

describe('chapitre 2 : le dock quatorze', () => {
  test('soluce complète', () => {
    let s = dock();
    expect(s.flags.arrive_dock).toBe(true);
    // La consigne est fermée tant que la radio de Prosper est muette.
    expect(resolveHotspot('use', hs('quai', 'porte9'), s, content)).not.toContainEqual({ goto: 'consigne' });
    s = use(s, 'quai', 'echelle'); // portillon grippé
    expect(s.inventory).not.toContain('lampe_radio');
    s = give(s, 'outil', 'quai', 'echelle');
    s = use(s, 'quai', 'echelle');
    expect(s.inventory).toContain('lampe_radio');
    s = give(s, 'lampe_radio', 'quai', 'prosper');
    expect(s.flags.radio_reparee).toBe(true);
    expect(s.inventory).not.toContain('lampe_radio');
    s = use(s, 'quai', 'porte9');
    expect(s.scene).toBe('consigne');

    // Le cadenas : bonne combinaison, mais pas sous les yeux du guetteur.
    s = use(s, 'consigne', 'casier107');
    expect(s.scene).toBe('cadenas');
    s = turnTo(s, 1, 0); s = turnTo(s, 2, 1); s = turnTo(s, 3, 3);
    s = use(s, 'cadenas', 'anse');
    expect(s.flags.casier_ouvert).toBe(false);
    s = use(s, 'cadenas', 'reculer');
    s = use(s, 'consigne', 'sortie');
    expect(s.scene).toBe('quai');
    s = give(s, 'outil', 'quai', 'boite');
    expect(s.flags.lampadaire_coupe).toBe(true);
    s = use(s, 'quai', 'porte9');
    s = use(s, 'consigne', 'casier107');
    s = use(s, 'cadenas', 'anse');
    expect(s.flags.casier_ouvert).toBe(true);
    expect(s.scene).toBe('consigne');
    expect(s.inventory).toEqual(expect.arrayContaining(['billet_passage', 'cylindre']));

    // Le cylindre se lit dans la machine de Prosper : souvenir, puis le guetteur.
    s = use(s, 'consigne', 'sortie');
    const fx = resolveItemOnHotspot('cylindre', hs('quai', 'guerite'), s, content);
    expect(fx).toContainEqual({ cutscene: 'flash_quai' });
    s = apply(s, fx);
    expect(s.flags.souvenir_quai).toBe(true);
    expect(s.scene).toBe('salon'); // Ilan rentre affronter Maëlle (chapitre 3)
  });

  test('une mauvaise combinaison ne fait rien', () => {
    let s = { ...dock(), scene: 'cadenas' };
    s.flags = { ...s.flags, lampadaire_coupe: true };
    s = use(s, 'cadenas', 'anse');
    expect(s.flags.casier_ouvert).toBe(false);
  });

  test('chaque bague fait le tour de ses six symboles', () => {
    let s = { ...dock(), scene: 'cadenas' };
    const start = s.flags.bague2;
    for (let i = 0; i < 6; i++) s = use(s, 'cadenas', 'bague2');
    expect(s.flags.bague2).toBe(start);
  });

  test('Prosper raconte la nuit d\'il y a sept ans une fois la radio réparée', () => {
    const d = content.dialogues.prosper;
    expect(d.topics.find((t) => t.id === 'nuit')!.if).toEqual(['radio_reparee']);
    expect(JSON.stringify(topic('prosper', 'nuit'))).toContain('oiseau doré');
  });

  test("l'aide suit la progression du dock", () => {
    let s = dock();
    const hints = content.scenes.quai.hints!;
    expect(nextHint(hints, s, {})?.id).toBe('entrer');
    s = { ...s, flags: { ...s.flags, consigne_ouverte: true, lampe_prise: true } };
    expect(nextHint(hints, s, {})?.id).toBe('guetteur');
  });
});
