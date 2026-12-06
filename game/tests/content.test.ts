import { describe, test, expect } from 'vitest';
import { content } from '../src/content';
import { newGame, applyStateEffect, type GameState } from '../src/engine/state';
import { resolveHotspot, resolveItemOnHotspot, resolveItemOnItem, resolveLookItem, visibleHotspots } from '../src/engine/interactions';
import { validateContent } from '../src/engine/validate';
import type { Effect } from '../src/engine/types';

const cantina = content.scenes.cantina;
const hs = (id: string) => {
  const h = cantina.hotspots.find((x) => x.id === id);
  if (!h) throw new Error('hotspot ' + id);
  return h;
};
const apply = (s: GameState, effects: Effect[]) => effects.reduce((acc, e) => applyStateEffect(e, acc), s);
const hasGoto = (effects: Effect[], scene: string) => effects.some((e) => 'goto' in e && e.goto === scene);
const count = (s: GameState, item: string) => s.inventory.filter((i) => i === item).length;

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

  test('full walkthrough opens the service door', () => {
    let s = newGame(content.game, content.scenes);
    let fx = resolveHotspot('use', hs('porte_service'), s, content);
    expect(hasGoto(fx, 'fin')).toBe(false);

    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    expect(count(s, 'jeton')).toBe(1);
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    expect(count(s, 'jeton')).toBe(1);

    s = apply(s, resolveItemOnHotspot('jeton', hs('gorrh'), s, content));
    expect(s.inventory).toContain('outil');
    expect(s.inventory).not.toContain('jeton');
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    expect(count(s, 'jeton')).toBe(0);

    s = apply(s, resolveItemOnHotspot('outil', hs('jukebox'), s, content));
    expect(count(s, 'cellule')).toBe(1);
    s = apply(s, resolveItemOnHotspot('outil', hs('jukebox'), s, content));
    expect(count(s, 'cellule')).toBe(1);

    s = apply(s, resolveItemOnHotspot('cellule', hs('panneau'), s, content));
    expect(s.flags.panneau_repare).toBeFalsy();
    expect(s.inventory).toContain('cellule');

    s = apply(s, resolveItemOnItem('outil', 'cellule', s, content));
    expect(s.inventory).toContain('cellule_recablee');
    expect(s.inventory).toContain('outil');
    expect(s.inventory).not.toContain('cellule');

    s = apply(s, resolveItemOnHotspot('cellule_recablee', hs('panneau'), s, content));
    expect(s.flags.panneau_repare).toBe(true);
    expect(s.inventory).not.toContain('cellule_recablee');

    // Dross surveille encore : la porte reste inutilisable.
    fx = resolveHotspot('use', hs('porte_service'), s, content);
    expect(hasGoto(fx, 'fin')).toBe(false);

    // Rendre la clé à Gorrh : il offre un verre à Dross.
    s = apply(s, resolveItemOnHotspot('outil', hs('gorrh'), s, content));
    expect(s.flags.dross_occupe).toBe(true);
    expect(s.inventory).not.toContain('outil');

    fx = resolveHotspot('use', hs('porte_service'), s, content);
    expect(hasGoto(fx, 'fin')).toBe(true);
  });

  test('giving the key back before the panel is fixed does not distract Dross', () => {
    let s = newGame(content.game, content.scenes);
    s = apply(s, resolveHotspot('use', hs('banquette'), s, content));
    s = apply(s, resolveItemOnHotspot('jeton', hs('gorrh'), s, content));
    s = apply(s, resolveItemOnHotspot('outil', hs('gorrh'), s, content));
    expect(s.flags.dross_occupe).toBeFalsy();
    expect(s.inventory).toContain('outil');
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

  test('validation detects an unknown intro', () => {
    const broken = structuredClone(content);
    broken.game.intro = 'inconnue';
    expect(validateContent(broken).length).toBeGreaterThan(0);
  });
});
