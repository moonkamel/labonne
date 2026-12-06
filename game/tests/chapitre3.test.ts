import { describe, test, expect } from 'vitest';
import { content } from '../src/content';
import { newGame, applyStateEffect, type GameState } from '../src/engine/state';
import { resolveHotspot, resolveItemOnHotspot, resolveItemOnItem, resolveLookItem, visibleHotspots } from '../src/engine/interactions';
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
const give = (s: GameState, item: string, id: string) => apply(s, resolveItemOnHotspot(item, hs(s.scene, id), s, content));
const enter = (s: GameState) => apply(s, pickReaction(content.scenes[s.scene].onEnter, s)?.do ?? []);
/** Fin du chapitre 2 : Ilan rentre avec le billet et l'oiseau démonté. */
const home = (): GameState => {
  const s0 = newGame(content.game, content.scenes);
  return enter({ ...s0, scene: 'salon', inventory: ['outil', 'oiseau_demonte', 'photo_lina', 'ticket', 'billet_passage'] });
};
const says = (fx: Effect[]) => fx.flatMap((e) => ('say' in e ? [e.say] : [])).join(' ');

describe("chapitre 3 : l'appartement", () => {
  test('soluce complète', () => {
    let s = home();
    expect(s.flags.arrive_salon).toBe(true);
    // Maëlle se tait tant qu'Ilan n'a pas fait le geste d'avant.
    expect(resolveHotspot('use', hs('salon', 'maelle'), s, content)).not.toContainEqual({ dialogue: 'maelle' });
    s = give(s, 'outil', 'lampe'); expect(s.flags.lampe_reparee).toBe(false);
    s = use(s, 'chaise'); expect(s.inventory).not.toContain('chaise');
    s = use(s, 'cafetiere'); expect(s.inventory).toContain('tasse');
    s = give(s, 'tasse', 'maelle');
    expect(s.flags.carnet).toBe(true);
    expect(resolveHotspot('use', hs('salon', 'maelle'), s, content)).toContainEqual({ dialogue: 'maelle' });
    s = use(s, 'chaise'); expect(s.inventory).not.toContain('chaise'); // « Pas celle-là. »
    s = give(s, 'outil', 'lampe');
    expect(s.flags.signal).toBe(true);
    s = use(s, 'chaise');
    expect(s.inventory).toContain('chaise');
    expect(visibleHotspots(content.scenes.salon, s).map((h) => h.id)).not.toContain('chaise');

    s = use(s, 'porte_chambre'); expect(s.scene).toBe('chambre');
    s = enter(s);
    s = use(s, 'mobile'); expect(s.inventory).not.toContain('etoile_cle'); // trop haut
    s = give(s, 'chaise', 'mobile'); expect(s.flags.chaise_posee).toBe(true);
    s = use(s, 'mobile'); expect(s.inventory).toContain('etoile_cle');
    s = give(s, 'outil', 'mobile'); expect(s.inventory).toContain('ressort_mobile');
    s = give(s, 'etoile_cle', 'tiroir');
    expect(s.flags.tiroir_ouvert).toBe(true);
    expect(s.inventory).toContain('lettres');
    s = apply(s, resolveItemOnItem('oiseau_demonte', 'ressort_mobile', s, content));
    expect(s.inventory).toContain('oiseau_repare');
    s = use(s, 'sortie'); expect(s.scene).toBe('salon');

    // Pas avant d'avoir lu les lettres.
    expect(says(resolveItemOnHotspot('oiseau_repare', hs('salon', 'maelle'), s, content))).toContain('Le tiroir d\'abord');
    s = apply(s, resolveLookItem('lettres', s, content));
    expect(s.flags.lettres_lues).toBe(true);
    // Lina a demandé un signal : l'oiseau attend.
    expect(says(resolveItemOnHotspot('oiseau_repare', hs('salon', 'maelle'), s, content))).toContain('Pas encore');
    s = use(s, 'lampe'); expect(s.scene).toBe('lampe_signal');
    s = enter(s);
    // Une erreur remet la séquence à zéro.
    s = use(s, 'levier'); s = use(s, 'levier'); expect(s.flags.eclats).toBe(0);
    for (const k of ['levier', 'volet', 'volet', 'levier', 'volet']) s = use(s, k);
    expect(s.flags.signal_lina).toBe(true);
    expect(s.scene).toBe('salon');
    const fx = resolveItemOnHotspot('oiseau_repare', hs('salon', 'maelle'), s, content);
    expect(fx).toContainEqual({ cutscene: 'flash_oiseau' });
    s = apply(s, fx);
    expect(s.flags.oiseau_entendu).toBe(true);
    expect(s.scene).toBe('clinique');
  });

  test("Maëlle ne parle jamais : toutes ses répliques sont écrites", () => {
    const all = JSON.stringify([content.dialogues.maelle, content.scenes.salon]);
    const lines = [...all.matchAll(/"say":"((?:[^"\\]|\\.)*)","by":"maelle"/g)].map((m) => m[1]);
    expect(lines.length).toBeGreaterThan(5);
    for (const l of lines) expect(l).toMatch(/^« .* »$/);
  });

  test("l'aide du salon suit la progression", () => {
    const s = home();
    const h = content.scenes.salon.hints!.filter((x) => evalConds(x.if, s) && !evalConds(x.solved, s));
    expect(h[0].id).toBe('carnet');
  });
});
