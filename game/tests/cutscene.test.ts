import { describe, test, expect } from 'vitest';
import { shotAt, cameraAt, coverRect, cuesBetween, cutsceneLength, lineAt, validateCutscene, glowAlive, dimAt } from '../src/engine/cutscene';
import type { CutsceneDef } from '../src/engine/types';

const def: CutsceneDef = {
  id: 'essai',
  speakers: { a: { name: 'A', color: '#ffffff' } },
  shots: [
    { image: 'a.jpg', duration: 1000, camera: { from: { zoom: 1, x: 0.5, y: 0.5 }, to: { zoom: 2, x: 0.8, y: 0.2 } } },
    { video: 'b.mp4', duration: 2000 },
  ],
  cues: [
    { at: 1500, say: { by: 'a', text: 'deux', dur: 500 } },
    { at: 0, sound: 'pluie', loop: true },
    { at: 200, say: { by: 'a', text: 'un', dur: 600 } },
    { at: 2900, stop: 'pluie' },
  ],
};

describe('cutscene timeline', () => {
  test('length is the sum of the shots', () => {
    expect(cutsceneLength(def)).toBe(3000);
  });

  test('finds the shot playing at a given time', () => {
    expect(shotAt(def, 0)).toEqual({ index: 0, start: 0, local: 0 });
    expect(shotAt(def, 999)).toEqual({ index: 0, start: 0, local: 999 });
    expect(shotAt(def, 1000)).toEqual({ index: 1, start: 1000, local: 0 });
    expect(shotAt(def, 5000)).toBeNull();
  });

  test('camera eases from start to end of the shot', () => {
    const s = def.shots[0];
    expect(cameraAt(s, 0)).toEqual({ zoom: 1, x: 0.5, y: 0.5 });
    expect(cameraAt(s, 1000)).toEqual({ zoom: 2, x: 0.8, y: 0.2 });
    const mid = cameraAt(s, 500);
    expect(mid.zoom).toBeCloseTo(1.5);
    expect(cameraAt(s, 100).zoom).toBeLessThan(1.1); // lent au départ
    expect(cameraAt(def.shots[1], 700)).toEqual({ zoom: 1, x: 0.5, y: 0.5 });
  });

  test('cover rect fills the view and keeps the focus in frame', () => {
    const r = coverRect(1280, 720, 640, 360, { zoom: 1, x: 0.5, y: 0.5 });
    expect(r.scale).toBeCloseTo(0.5);
    expect(r.x).toBeCloseTo(0);
    expect(r.y).toBeCloseTo(0);
    const z = coverRect(1280, 720, 640, 360, { zoom: 2, x: 1, y: 0 });
    expect(z.scale).toBeCloseTo(1);
    // clamped: the image never leaves a gap
    expect(z.x).toBeCloseTo(640 - 1280);
    expect(z.y).toBeCloseTo(0);
  });

  test('cues are returned in time order within a window', () => {
    expect(cuesBetween(def, 0, 300).map((c) => c.at)).toEqual([0, 200]);
    expect(cuesBetween(def, 300, 3000).map((c) => c.at)).toEqual([1500, 2900]);
    expect(cuesBetween(def, 300, 1500)).toEqual([]);
  });

  test('the subtitle shown is the line being spoken', () => {
    expect(lineAt(def, 100)).toBeNull();
    expect(lineAt(def, 300)?.text).toBe('un');
    expect(lineAt(def, 900)).toBeNull();
    expect(lineAt(def, 1700)?.text).toBe('deux');
  });

  test('validation reports unknown speakers and cues past the end', () => {
    expect(validateCutscene(def)).toEqual([]);
    const broken = structuredClone(def);
    broken.cues.push({ at: 4000, sound: 'x' }, { at: 10, say: { by: 'zz', text: '?', dur: 100 } });
    broken.shots.push({ duration: 100 });
    const errs = validateCutscene(broken);
    expect(errs.some((e) => e.includes('zz'))).toBe(true);
    expect(errs.some((e) => e.includes('4000'))).toBe(true);
    expect(errs.some((e) => e.includes('image'))).toBe(true);
  });

  test("un halo s'éteint à until", () => {
    const g = { x: 0.5, y: 0.5, r: 0.1, color: '#ffffff', until: 2000 };
    expect(glowAlive(g, 1999)).toBe(true);
    expect(glowAlive(g, 2000)).toBe(false);
    expect(glowAlive({ ...g, until: undefined }, 99999)).toBe(true);
  });

  test("l'image s'assombrit quand la lumière s'éteint", () => {
    const shot = { image: 'a.jpg', duration: 5000, dim: { at: 2000, amount: 0.6 } };
    expect(dimAt(shot, 1999)).toBe(0);
    expect(dimAt(shot, 2200)).toBeGreaterThan(0.5);
    expect(dimAt(shot, 4000)).toBeCloseTo(0.6);
    expect(dimAt({ image: 'a.jpg', duration: 10 }, 5)).toBe(0);
  });
});
