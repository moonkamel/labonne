import { describe, test, expect } from 'vitest';
import { content } from '../src/content';
import { newGame, applyStateEffect, type GameState } from '../src/engine/state';
import { resolveHotspot, resolveItemOnHotspot, resolveItemOnItem, resolveLookItem, visibleHotspots } from '../src/engine/interactions';
import { validateContent } from '../src/engine/validate';
import type { Effect } from '../src/engine/types';
import { evalConds, pickReaction } from '../src/engine/conditions';
import { nextHint } from '../src/engine/hints';
import { pointInPolygon } from '../src/engine/geometry';

const cantina = content.scenes.cantina;
const hs = (id: string) => {
  const h = cantina.hotspots.find((x) => x.id === id);
  if (!h) throw new Error('hotspot ' + id);
  return h;
};
const apply = (s: GameState, effects: Effect[]) => effects.reduce((acc, e) => applyStateEffect(e, acc), s);
const hasGoto = (effects: Effect[], scene: string) => effects.some((e) => 'goto' in e && e.goto === scene);
const count = (s: GameState, item: string) => s.inventory.filter((i) => i === item).length;
const topic = (d: string, t: string) => {
  const x = content.dialogues[d].topics.find((k) => k.id === t);
  if (!x) throw new Error(`sujet ${d}.${t}`);
  return x.do;
};
/** New game after the arrival narration (onEnter). */
const arrive = () => {
  const s = newGame(content.game, content.scenes);
  return apply(s, pickReaction(cantina.onEnter, s)?.do ?? []);
};
const solvedUpToPanel = () => {
  let s = apply(arrive(), topic('nessa', 'lina'));
  s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
  s = apply(s, resolveItemOnHotspot('jeton', hs('gorrh'), s, content));
  s = apply(s, resolveItemOnHotspot('outil', hs('jukebox'), s, content));
  s = apply(s, resolveHotspot('look', hs('jukebox'), s, content));
  s = apply(s, resolveItemOnItem('outil', 'cellule', s, content));
  return apply(s, resolveItemOnHotspot('cellule_recablee', hs('panneau'), s, content));
};
const solvedToEnd = () => {
  let s = solvedUpToPanel();
  s = apply(s, resolveItemOnItem('oiseau', 'outil', s, content));
  s = apply(s, resolveItemOnHotspot('outil', hs('gorrh'), s, content));
  s = apply(s, resolveItemOnItem('ressort', 'boite', s, content));
  return apply(s, resolveItemOnHotspot('boite_reparee', hs('nessa'), s, content));
};

describe('content', () => {
  test('is valid', () => {
    expect(validateContent(content)).toEqual([]);
  });

  test('validation detects a combo towards an unknown item', () => {
    const broken = structuredClone(content);
    broken.combos[0].do.push({ give: 'inconnu' });
    expect(validateContent(broken).length).toBeGreaterThan(0);
  });

  test('validation detects a non walkable spawn', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.spawn = [-50, -50];
    expect(validateContent(broken).length).toBeGreaterThan(0);
  });

  test('validation detects a degenerate occluder', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.occluders = [{ polygon: [[0, 0], [10, 0]], y: 100 }];
    expect(validateContent(broken).length).toBeGreaterThan(0);
  });

  test('every hotspot and item says something when looked at', () => {
    const s = newGame(content.game, content.scenes);
    for (const h of cantina.hotspots) expect(resolveHotspot('look', h, s, content).length).toBeGreaterThan(0);
    for (const it of content.items) expect(resolveLookItem(it.id, s, content).length).toBeGreaterThan(0);
  });

  test('soluce complète : de l\'arrivée à la boîte ouverte', () => {
    let s = arrive();
    expect(s.inventory).toEqual(['oiseau']);
    let fx = resolveHotspot('use', hs('porte_service'), s, content);
    expect(hasGoto(fx, 'quai')).toBe(false);

    // Nessa confie la boîte.
    s = apply(s, topic('nessa', 'lina'));
    expect(s.inventory).toContain('boite');
    expect(s.flags.nessa_parle).toBe(true);

    // Piste A : jeton → clé → cellule → panneau → Gorrh aveugle le guetteur.
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    expect(count(s, 'jeton')).toBe(1);
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    expect(count(s, 'jeton')).toBe(1);
    s = apply(s, resolveItemOnHotspot('jeton', hs('gorrh'), s, content));
    expect(s.inventory).toContain('outil');
    expect(s.inventory).not.toContain('jeton');
    s = apply(s, resolveItemOnHotspot('outil', hs('jukebox'), s, content));
    expect(count(s, 'cellule')).toBe(1);

    // Piste B : la carte des titres déclenche le souvenir et donne le code.
    fx = resolveHotspot('look', hs('jukebox'), s, content);
    expect(fx).toContainEqual({ cutscene: 'flash_lina_1' });
    s = apply(s, fx);
    expect(s.flags.code_connu).toBe(true);

    s = apply(s, resolveItemOnItem('outil', 'cellule', s, content));
    expect(s.inventory).toContain('cellule_recablee');
    s = apply(s, resolveItemOnHotspot('cellule_recablee', hs('panneau'), s, content));
    expect(s.flags.panneau_repare).toBe(true);
    s = apply(s, resolveItemOnHotspot('outil', hs('gorrh'), s, content));
    expect(s.flags.guetteur_aveugle).toBe(true);

    // Piste C : le ressort de l'oiseau répare la serrure.
    s = apply(s, resolveItemOnItem('oiseau', 'outil', s, content));
    expect(s.inventory).toEqual(expect.arrayContaining(['ressort', 'oiseau_demonte']));
    expect(s.inventory).not.toContain('oiseau');
    s = apply(s, resolveItemOnItem('ressort', 'boite', s, content));
    expect(s.inventory).toContain('boite_reparee');
    expect(s.inventory).not.toContain('boite');

    // Dénouement.
    s = apply(s, resolveItemOnHotspot('boite_reparee', hs('nessa'), s, content));
    expect(s.flags.boite_ouverte).toBe(true);
    expect(s.inventory).toEqual(expect.arrayContaining(['photo_lina', 'ticket']));
    expect(visibleHotspots(cantina, s).map((h) => h.id)).not.toContain('nessa');
    fx = resolveHotspot('use', hs('porte_service'), s, content);
    expect(hasGoto(fx, 'quai')).toBe(true);
  });

  test('rendre la clé avant d\'avoir pris le ressort ne bloque pas la partie', () => {
    let s = solvedUpToPanel();
    s = apply(s, resolveItemOnHotspot('outil', hs('gorrh'), s, content));
    expect(s.flags.guetteur_aveugle).toBe(true);
    expect(s.inventory).toContain('outil'); // Gorrh la laisse tant que l'oiseau n'est pas démonté
    s = apply(s, resolveItemOnItem('oiseau', 'outil', s, content));
    expect(s.inventory).toContain('ressort');
  });

  test('rendre la clé avant de réparer le panneau ne distrait pas le guetteur', () => {
    let s = apply(arrive(), topic('nessa', 'lina'));
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    s = apply(s, resolveItemOnHotspot('jeton', hs('gorrh'), s, content));
    s = apply(s, resolveItemOnHotspot('outil', hs('gorrh'), s, content));
    expect(s.flags.guetteur_aveugle).toBeFalsy();
    expect(s.inventory).toContain('outil');
  });

  test('boîte réparée sous les yeux du guetteur : refus sans perte', () => {
    let s = apply(arrive(), topic('nessa', 'lina'));
    s = { ...s, flags: { ...s.flags, code_connu: true }, inventory: [...s.inventory.filter((i) => i !== 'boite'), 'boite_reparee'] };
    const after = apply(s, resolveItemOnHotspot('boite_reparee', hs('nessa'), s, content));
    expect(after.flags.boite_ouverte).toBeFalsy();
    expect(after.inventory).toContain('boite_reparee');
  });

  test('boîte sans le code : refus sans perte', () => {
    let s = apply(arrive(), topic('nessa', 'lina'));
    s = { ...s, flags: { ...s.flags, guetteur_aveugle: true }, inventory: [...s.inventory.filter((i) => i !== 'boite'), 'boite_reparee'] };
    const after = apply(s, resolveItemOnHotspot('boite_reparee', hs('nessa'), s, content));
    expect(after.flags.boite_ouverte).toBeFalsy();
    expect(after.inventory).toContain('boite_reparee');
  });

  test('aucun texte ne parle de pouvoir, de Vey ou de dette', () => {
    const text = JSON.stringify([content.items, content.combos, content.scenes, content.dialogues, content.cutscenes, content.game]);
    expect(text.match(/Vey|dette|pouvoir|Kerran|crépite|Dross/gi)).toBeNull();
  });

  test("chaque piste d'aide finit par être résolue par la soluce", () => {
    const hints = cantina.hints ?? [];
    expect(hints.length).toBeGreaterThanOrEqual(3);
    for (const h of hints) expect(h.texts).toHaveLength(3);
    const end = solvedToEnd();
    const unsolved = hints.filter((h) => h.solved.length && !evalConds(h.solved, end)).map((h) => h.id);
    expect(unsolved).toEqual([]);
    // L'aide commence par la première piste dès l'arrivée.
    expect(nextHint(hints, arrive(), {})?.id).toBe(hints[0].id);
  });

  test('unplanned item use gives the generic line and keeps the item', () => {
    let s = newGame(content.game, content.scenes);
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    const fx = resolveItemOnHotspot('jeton', hs('entree'), s, content);
    expect(fx).toEqual([{ say: content.game.texts.cantDo }]);
    expect(apply(s, fx).inventory).toContain('jeton');
  });

  test('unknown combination gives the generic line', () => {
    const s = newGame(content.game, content.scenes);
    expect(resolveItemOnItem('jeton', 'outil', s, content)).toEqual([{ say: content.game.texts.cantCombine }]);
  });

  test('visibleHotspots honours conditions', () => {
    const scene = structuredClone(cantina);
    scene.hotspots[0].if = ['cache'];
    const s = newGame(content.game, content.scenes);
    expect(visibleHotspots(scene, s).map((h) => h.id)).not.toContain(scene.hotspots[0].id);
  });
});

describe('condition checks', () => {
  test('validation detects a condition on an undeclared flag', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.hotspots[0].look.unshift({ if: ['flag_fantome'], do: [{ say: '...' }] });
    expect(validateContent(broken).join()).toContain('flag_fantome');
  });
  test('validation detects a condition on an unknown item', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.hotspots[0].look.unshift({ if: ['!has:objet_fantome'], do: [{ say: '...' }] });
    expect(validateContent(broken).join()).toContain('objet_fantome');
  });
});

describe('cinématiques', () => {
  test('every file a cutscene uses exists in public/', async () => {
    const fsName = 'node:fs';
    const { existsSync } = (await import(/* @vite-ignore */ fsName)) as { existsSync(p: string): boolean };
    const missing: string[] = [];
    for (const cs of Object.values(content.cutscenes ?? {})) {
      const files = [...cs.shots.flatMap((s) => [s.image, s.video]), ...cs.cues.flatMap((c) => [c.sound, c.say?.audio])];
      for (const f of files) if (f && !existsSync(`public/${f}`)) missing.push(f);
    }
    expect(missing).toEqual([]);
  });

  test('a new game starts with the intro', () => {
    expect(content.game.intro && content.cutscenes?.[content.game.intro]).toBeTruthy();
  });

  test('validation détecte une cinématique inconnue dans un effet', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.hotspots[0].look.unshift({ do: [{ cutscene: 'inconnue' }] });
    expect(validateContent(broken).join()).toContain('inconnue');
  });

  test('validation detects an unknown intro', () => {
    const broken = structuredClone(content);
    broken.game.intro = 'inconnue';
    expect(validateContent(broken).length).toBeGreaterThan(0);
  });
});

describe('zones au toucher', () => {
  // La pièce choisit la dernière zone de la liste qui contient le point touché :
  // une zone entièrement recouverte par celles qui la suivent ne peut plus être touchée.
  test.each(Object.keys(content.scenes))('chaque zone de « %s » reste touchable', (id) => {
    const list = content.scenes[id].hotspots;
    const top = (p: [number, number]) => [...list].reverse().find((o) => pointInPolygon(p, o.polygon))?.id;
    for (const h of list) {
      let ok = false;
      for (let x = 2; x < 640 && !ok; x += 4) for (let y = 2; y < 336 && !ok; y += 4) ok = top([x, y]) === h.id;
      expect(ok, `${id}.${h.id}`).toBe(true);
    }
  });
});
