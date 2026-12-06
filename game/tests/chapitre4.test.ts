import { describe, test, expect } from 'vitest';
import { content } from '../src/content';
import { newGame, applyStateEffect, type GameState } from '../src/engine/state';
import { resolveHotspot, resolveItemOnHotspot, visibleHotspots } from '../src/engine/interactions';
import type { Effect } from '../src/engine/types';
import { pickReaction, evalConds } from '../src/engine/conditions';

/** Applique les effets ; `goto` (géré par la scène Phaser en jeu) change la scène courante. */
const apply = (s: GameState, effects: Effect[]) =>
  effects.reduce((acc, e) => ('goto' in e ? { ...acc, scene: e.goto } : applyStateEffect(e, acc)), s);
const hs = (scene: string, id: string) => {
  const h = content.scenes[scene].hotspots.find((x) => x.id === id);
  if (!h) throw new Error(`hotspot ${scene}.${id}`);
  return h;
};
const use = (s: GameState, id: string) => apply(s, resolveHotspot('use', hs(s.scene, id), s, content));
const look = (s: GameState, id: string) => apply(s, resolveHotspot('look', hs(s.scene, id), s, content));
const give = (s: GameState, item: string, id: string) => apply(s, resolveItemOnHotspot(item, hs(s.scene, id), s, content));
const enter = (s: GameState) => apply(s, pickReaction(content.scenes[s.scene].onEnter, s)?.do ?? []);
const says = (fx: Effect[]) => fx.flatMap((e) => ('say' in e ? [e.say] : [])).join(' ');
const arrive = (): GameState => {
  const s0 = newGame(content.game, content.scenes);
  return enter({ ...s0, scene: 'clinique', inventory: ['outil', 'photo_lina', 'ticket'] });
};
const hint = (s: GameState) => content.scenes[s.scene].hints!.filter((x) => evalConds(x.if, s) && !evalConds(x.solved, s))[0]?.id;

describe('chapitre 4 : la clinique', () => {
  test('soluce complète', () => {
    let s = arrive();
    expect(s.flags.arrive_clinique).toBe(true);
    // La porte des archives est morte, la porte du bloc ne s'ouvre pas sur parole.
    s = use(s, 'porte_archives'); expect(s.scene).toBe('clinique');
    s = use(s, 'porte_bloc'); expect(s.flags.voix_entendue).toBe(true); expect(s.flags.ferrant_sortie).toBe(false);
    // Piste du courant.
    s = use(s, 'roue'); expect(s.inventory).not.toContain('bandage');
    s = give(s, 'outil', 'roue'); expect(s.inventory).toContain('bandage');
    expect(visibleHotspots(content.scenes.clinique, s).map((h) => h.id)).not.toContain('roue');
    s = give(s, 'bandage', 'generateur'); expect(s.flags.courant).toBe(true); expect(s.inventory).not.toContain('bandage');
    s = use(s, 'porte_archives'); expect(s.scene).toBe('clinique'); // pas de code
    // Piste de la cicatrice.
    s = look(s, 'miroir'); expect(s.flags.cicatrice_vue).toBe(true);
    s = use(s, 'porte_bloc'); expect(s.flags.ferrant_sortie).toBe(true);
    expect(resolveHotspot('use', hs('clinique', 'ferrant'), s, content)).toContainEqual({ dialogue: 'ferrant' });
    s = use(s, 'porte_archives'); expect(s.scene).toBe('archives');
    s = enter(s); expect(s.flags.entre_archives).toBe(true);

    // Le râtelier : mauvais ordre, mauvaise histoire.
    s = use(s, 'ratelier'); expect(s.scene).toBe('ratelier');
    expect(says(resolveHotspot('use', hs('ratelier', 'levier'), s, content))).toContain('Mauvais ordre');
    // Cartable, étoile, cœur, parapluie.
    const want = [2, 0, 1, 3];
    want.forEach((k, i) => { while (s.flags[`cyl${i + 1}`] !== k) s = use(s, `berceau${i + 1}`); });
    const fx = resolveHotspot('use', hs('ratelier', 'levier'), s, content);
    expect(fx).toContainEqual({ cutscene: 'flash_coeur' });
    s = apply(s, fx);
    expect(s.flags.coeur_vu).toBe(true); expect(s.scene).toBe('archives');
    s = enter(s); expect(s.flags.abel_arrive).toBe(true);
    expect(hint(s)).toBe('fuite');
    s = use(s, 'trappe'); expect(s.flags.fuite).toBe(true);
    expect(s.scene).toBe('fin');
    expect(content.scenes.fin.name).toBe('Fin du chapitre 4');
  });

  test("la trappe reste fermée tant qu'Abel n'est pas là", () => {
    const s = { ...arrive(), scene: 'archives' };
    expect(use(s, 'trappe').scene).toBe('archives');
  });

  test("l'aide du hall suit la progression", () => {
    let s = arrive();
    expect(hint(s)).toBe('porte');
    s = apply(s, [{ set: 'cicatrice_vue' }, { set: 'ferrant_sortie' }]);
    expect(hint(s)).toBe('courant');
    s = apply(s, [{ set: 'courant' }]);
    expect(hint(s)).toBe('archives');
  });

  test('le râtelier affiche une étiquette par berceau, quel que soit le cylindre', () => {
    const props = content.scenes.ratelier.props!;
    for (let n = 1; n <= 4; n++) for (let k = 0; k < 4; k++) {
      expect(props.filter((p) => p.if?.includes(`cyl${n}==${k}`))).toHaveLength(1);
    }
  });
});
