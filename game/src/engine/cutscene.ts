import type { CutCam, CutCue, CutShot, CutsceneDef } from './types';

const STILL: CutCam = { zoom: 1, x: 0.5, y: 0.5 };

export function cutsceneLength(def: CutsceneDef): number {
  return def.shots.reduce((a, s) => a + s.duration, 0);
}

/** The shot playing at time `t` (ms), or null once the cutscene is over. */
export function shotAt(def: CutsceneDef, t: number): { index: number; start: number; local: number } | null {
  let start = 0;
  for (let i = 0; i < def.shots.length; i++) {
    const d = def.shots[i].duration;
    if (t < start + d) return { index: i, start, local: Math.max(0, t - start) };
    start += d;
  }
  return null;
}

const smooth = (u: number) => u * u * (3 - 2 * u);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Camera of a shot at local time `local`, eased in and out. */
export function cameraAt(shot: CutShot, local: number): CutCam {
  if (!shot.camera) return { ...STILL };
  const u = smooth(Math.min(1, Math.max(0, local / shot.duration)));
  const { from, to } = shot.camera;
  return { zoom: lerp(from.zoom, to.zoom, u), x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) };
}

/** Where to draw an iw×ih image so that it covers a vw×vh view with the focus point centred (never leaving a gap). */
export function coverRect(iw: number, ih: number, vw: number, vh: number, cam: CutCam): { x: number; y: number; scale: number } {
  const scale = Math.max(vw / iw, vh / ih) * Math.max(1, cam.zoom);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const x = clamp(vw / 2 - cam.x * iw * scale, vw - iw * scale, 0);
  const y = clamp(vh / 2 - cam.y * ih * scale, vh - ih * scale, 0);
  return { x, y, scale };
}

/** Cues with t0 <= at < t1, in time order. */
export function cuesBetween(def: CutsceneDef, t0: number, t1: number): CutCue[] {
  return def.cues.filter((c) => c.at >= t0 && c.at < t1).sort((a, b) => a.at - b.at);
}

/** The line whose subtitle is on screen at time `t`. */
export function lineAt(def: CutsceneDef, t: number): (CutCue['say'] & { at: number }) | null {
  let found: (CutCue['say'] & { at: number }) | null = null;
  for (const c of def.cues) {
    if (c.say && t >= c.at && t < c.at + c.say.dur && (!found || c.at > found.at)) found = { ...c.say, at: c.at };
  }
  return found;
}

export function validateCutscene(def: CutsceneDef): string[] {
  const errors: string[] = [];
  const end = cutsceneLength(def);
  def.shots.forEach((s, i) => {
    if (!s.image && !s.video) errors.push(`cinématique ${def.id}: plan ${i} sans image ni vidéo`);
    if (!(s.duration > 0)) errors.push(`cinématique ${def.id}: plan ${i} de durée nulle`);
  });
  for (const c of def.cues) {
    if (c.at < 0 || c.at >= end) errors.push(`cinématique ${def.id}: repère à ${c.at} ms hors de la durée (${end} ms)`);
    if (c.say && !def.speakers[c.say.by]) errors.push(`cinématique ${def.id}: locuteur inconnu « ${c.say.by} »`);
  }
  return errors;
}

/** A halo with `until` (ms local to the shot) is switched off from that time. */
export function glowAlive(glow: { until?: number }, local: number): boolean {
  return glow.until === undefined || local < glow.until;
}

/** Darkness (0..1) added over the picture: 0 before `dim.at`, then reaches `amount` quickly (a light going out). */
export function dimAt(shot: CutShot, local: number): number {
  if (!shot.dim || local < shot.dim.at) return 0;
  return shot.dim.amount * Math.min(1, (local - shot.dim.at) / 150);
}
