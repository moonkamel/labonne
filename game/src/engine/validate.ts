import type { Cond, Effect, GameContent, Reaction } from './types';
import { isWalkable } from './geometry';
import { validateCutscene } from './cutscene';
import { condFlag } from './conditions';

export const NARRATOR = 'narrateur';

/** Cross-reference checks on the content; returns human readable errors. */
export function validateContent(c: GameContent): string[] {
  const errors: string[] = [];
  const items = new Set(c.items.map((i) => i.id));
  const c_flags = c.game.initialFlags;
  const actors = new Set(Object.values(c.scenes).flatMap((s) => s.actors.map((a) => a.id)));

  const checkEffects = (where: string, fx: Effect[]) => {
    for (const e of fx) {
      if ('give' in e && !items.has(e.give)) errors.push(`${where}: objet inconnu « ${e.give} »`);
      if ('take' in e && !items.has(e.take)) errors.push(`${where}: objet inconnu « ${e.take} »`);
      if ('goto' in e && !c.scenes[e.goto]) errors.push(`${where}: scène inconnue « ${e.goto} »`);
      if ('cutscene' in e && !c.cutscenes?.[e.cutscene]) errors.push(`${where}: cinématique inconnue « ${e.cutscene} »`);
      if ('dialogue' in e && !c.dialogues[e.dialogue]) errors.push(`${where}: dialogue inconnu « ${e.dialogue} »`);
      if ('say' in e && e.by && e.by !== 'player' && e.by !== NARRATOR && !actors.has(e.by)) {
        errors.push(`${where}: locuteur inconnu « ${e.by} »`);
      }
      if ('set' in e && !(e.set in c.game.initialFlags)) errors.push(`${where}: flag non déclaré « ${e.set} »`);
    }
  };
  const checkConds = (where: string, cs: Cond[] | undefined) => {
    for (const raw of cs ?? []) {
      const c = raw.startsWith('!') ? raw.slice(1) : raw;
      if (c.startsWith('has:')) { if (!items.has(c.slice(4))) errors.push(`${where}: condition sur un objet inconnu « ${c.slice(4)} »`); }
      else if (!(condFlag(c)! in c_flags)) errors.push(`${where}: condition sur un flag non déclaré « ${c} »`);
    }
  };
  const checkReactions = (where: string, rs: Reaction[] | undefined) => (rs ?? []).forEach((r, i) => {
    checkConds(`${where}[${i}]`, r.if);
    checkEffects(`${where}[${i}]`, r.do);
  });

  if (!c.scenes[c.game.startScene]) errors.push(`scène de départ inconnue « ${c.game.startScene} »`);
  if (c.game.intro && !c.cutscenes?.[c.game.intro]) errors.push(`cinématique d'introduction inconnue « ${c.game.intro} »`);
  for (const cs of Object.values(c.cutscenes ?? {})) errors.push(...validateCutscene(cs));
  for (const it of c.items) checkReactions(`objet ${it.id}`, it.look);
  for (const k of c.combos) {
    if (!items.has(k.a) || !items.has(k.b)) errors.push(`combinaison ${k.a}+${k.b}: objet inconnu`);
    checkEffects(`combinaison ${k.a}+${k.b}`, k.do);
  }
  for (const d of Object.values(c.dialogues)) {
    if (!actors.has(d.actor)) errors.push(`dialogue ${d.id}: acteur inconnu « ${d.actor} »`);
    checkEffects(`dialogue ${d.id} accueil`, d.greeting);
    for (const t of d.topics) { checkConds(`dialogue ${d.id}.${t.id}`, t.if); checkEffects(`dialogue ${d.id}.${t.id}`, t.do); }
  }
  for (const s of Object.values(c.scenes)) {
    if (s.walk) {
      if (s.walk.polygon.length < 3) errors.push(`scène ${s.id}: zone marchable < 3 points`);
      if (!isWalkable(s.spawn, s.walk)) errors.push(`scène ${s.id}: point d'apparition hors zone marchable`);
    }
    checkReactions(`scène ${s.id} onEnter`, s.onEnter);
    (s.occluders ?? []).forEach((o, i) => {
      if (o.polygon.length < 3) errors.push(`scène ${s.id}: premier plan ${i} < 3 points`);
    });
    for (const h of s.hints ?? []) {
      checkConds(`scène ${s.id} aide ${h.id} si`, h.if);
      checkConds(`scène ${s.id} aide ${h.id} résolue`, h.solved);
      if (h.texts.length !== 3) errors.push(`scène ${s.id} aide ${h.id}: il faut trois textes`);
    }
    for (const a of s.actors) checkConds(`scène ${s.id} acteur ${a.id}`, a.if);
    for (const a of s.actors) (a.alt ?? []).forEach((p, i) => checkConds(`scène ${s.id} acteur ${a.id} position ${i}`, p.if));
    (s.props ?? []).forEach((p, i) => {
      checkConds(`scène ${s.id} image posée ${i}`, p.if);
      if (!(p.w > 0 && p.h > 0)) errors.push(`scène ${s.id}: image posée ${i} sans taille`);
    });
    (s.ambient ?? []).forEach((a, i) => {
      const w = `scène ${s.id} ambiance ${i} (${a.type})`;
      checkConds(w, a.if);
      if (a.type === 'rain' && a.polygon.length < 3) errors.push(`${w}: zone < 3 points`);
      const color = 'color' in a ? a.color : undefined;
      if (color !== undefined && !/^#[0-9a-fA-F]{6}$/.test(color)) errors.push(`${w}: couleur invalide « ${color} »`);
    });
    for (const h of s.hotspots) {
      const w = `scène ${s.id} hotspot ${h.id}`;
      checkConds(w, h.if);
      if (h.polygon.length < 3) errors.push(`${w}: polygone < 3 points`);
      if (h.approach && s.walk && !isWalkable(h.approach, s.walk)) errors.push(`${w}: point d'approche hors zone marchable`);
      checkReactions(`${w} look`, h.look);
      checkReactions(`${w} use`, h.use);
      for (const [item, rs] of Object.entries(h.useItem ?? {})) {
        if (!items.has(item)) errors.push(`${w}: useItem objet inconnu « ${item} »`);
        checkReactions(`${w} useItem ${item}`, rs);
      }
    }
  }
  return errors;
}
