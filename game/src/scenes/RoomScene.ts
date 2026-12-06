import Phaser from 'phaser';
import { content } from '../content';
import type { Effect, GameContent, HotspotDef, Pt, SceneDef } from '../engine/types';
import { newGame, applyStateEffect, type GameState } from '../engine/state';
import { saveGame, loadGame, clearSave } from '../engine/save';
import { pointInPolygon, closestWalkablePoint } from '../engine/geometry';
import { findPath, scaleAt } from '../engine/pathfinding';
import { pickReaction } from '../engine/conditions';
import { visibleTopics } from '../engine/dialogue';
import { resolveHotspot, resolveItemOnHotspot, resolveItemOnItem, resolveLookItem, visibleHotspots } from '../engine/interactions';
import { NARRATOR } from '../engine/validate';
import { facingFor, walkFrame, type Facing } from '../engine/facing';
import { runScript, type ScriptHost } from './ScriptRunner';
import { Ambient } from './Ambient';
import { ActorView } from './ActorView';
import { involvedActors, actorPlacement, visibleActors } from '../engine/actors';
import { evalConds } from '../engine/conditions';
import { Subtitles } from '../ui/Subtitles';
import { ActionMenu, type Verb } from '../ui/ActionMenu';
import { Inventory } from '../ui/Inventory';
import { DialogueBox } from '../ui/DialogueBox';
import { GameMenu } from '../ui/GameMenu';
import { HintButton } from '../ui/HintButton';
import { nextHint } from '../engine/hints';
import { ROOM_H, W, PALETTE, hex, textStyle } from '../ui/style';

const FADE_MS = 300;
/** Long press on the room: shows the hotspots instead of acting. */
const LONG_PRESS_MS = 500;
const LONG_PRESS_SLOP = 10;
const REVEAL_MS = 2000;

interface Press { x: number; y: number; touch: boolean; right: boolean; long: boolean; timer: Phaser.Time.TimerEvent }

export class RoomScene extends Phaser.Scene implements ScriptHost {
  readonly content: GameContent = content;
  private state!: GameState;
  /** Everything drawn for the current room (destroyed on rebuild). Depth = y for sorting. */
  private roomObjects: Phaser.GameObjects.GameObject[] = [];
  private ambient: Ambient | null = null;
  private actorViews = new Map<string, ActorView>();
  /** Actors interrupted by an interaction (count of running scripts involving them). */
  private engaged = new Map<string, number>();
  private speaking: string | null = null;
  private player: Phaser.GameObjects.Container | null = null;
  private playerImg: Phaser.GameObjects.Image | null = null;
  private facing: Facing = { view: 'front', flip: false };
  private walkTime = 0;
  private walkDist = 0;
  private path: Pt[] = [];
  private arrive: ((ok: boolean) => void) | null = null;
  private busy = 0;
  private selected: string | null = null;
  private hint!: Phaser.GameObjects.Text;
  private subtitles!: Subtitles;
  private menu!: ActionMenu;
  private inventory!: Inventory;
  private dialogueBox!: DialogueBox;
  private caption: Phaser.GameObjects.Text | null = null;
  /** Resolves the flashback being played (room paused under the cutscene). */
  private onResume: (() => void) | null = null;
  /** Hint texts already given per thread (this session). */
  private hintShown: Record<string, number> = {};
  private press: Press | null = null;
  private reveal: Phaser.GameObjects.Graphics | null = null;
  /** Set by the debug editor: when true the room ignores game input. */
  editing = false;

  constructor() { super('room'); }

  preload(): void {
    for (const sc of Object.values(this.content.scenes)) {
      if (sc.image) this.load.image(`bg:${sc.id}`, import.meta.env.BASE_URL + sc.image);
    }
    for (const sc of Object.values(this.content.scenes)) {
      for (const a of sc.actors) {
        if (a.sprite) this.load.image(`actor:${a.id}`, import.meta.env.BASE_URL + a.sprite);
        if (a.idle) this.load.spritesheet(`actorIdle:${a.id}`, import.meta.env.BASE_URL + a.idle.sheet, { frameWidth: a.idle.frameWidth, frameHeight: a.idle.frameHeight });
      }
    }
    const props = new Set(Object.values(this.content.scenes).flatMap((sc) => (sc.props ?? []).map((p) => p.image)));
    for (const img of props) this.load.image(`prop:${img}`, import.meta.env.BASE_URL + img);
    for (const it of this.content.items) if (it.icon) this.load.image(`item:${it.id}`, import.meta.env.BASE_URL + it.icon);
    const sprites = this.content.game.player.sprites;
    if (sprites) for (const [view, path] of Object.entries(sprites)) this.load.image(`pl:${view}`, import.meta.env.BASE_URL + path);
    for (const [view, anim] of Object.entries(this.content.game.player.walk ?? {})) {
      this.load.spritesheet(`plwalk:${view}`, import.meta.env.BASE_URL + anim.sheet, { frameWidth: anim.frameWidth, frameHeight: anim.frameHeight });
    }
  }

  create(): void {
    // scene.restart() reuses this instance: drop anything left by the previous run.
    this.busy = 0;
    this.engaged.clear();
    this.speaking = null;
    this.path = [];
    this.arrive = null;
    this.selected = null;
    this.hintShown = {};
    this.press = null;
    this.reveal = null;
    if (this.onResume) { this.events.off('resume', this.onResume); this.onResume = null; }
    const loaded = loadGame();
    this.state = loaded && this.content.scenes[loaded.scene] ? loaded : newGame(this.content.game, this.content.scenes);
    // Nouvelle partie : la cinématique d'introduction passe d'abord (la partie est déjà enregistrée, elle ne rejoue pas ; pas en mode debug).
    const intro = this.content.game.intro;
    const editing = new URLSearchParams(location.search).get('debug') === '1';
    if (!loaded && !editing && intro && this.content.cutscenes?.[intro]) {
      this.persist();
      this.scene.start('cutscene', { id: intro, next: 'room' });
      return;
    }
    this.input.mouse?.disableContextMenu();
    this.hint = this.add.text(W / 2, 8, '', textStyle(14, PALETTE.amber)).setOrigin(0.5, 0).setDepth(19000);
    this.subtitles = new Subtitles(this);
    this.menu = new ActionMenu(this);
    this.dialogueBox = new DialogueBox(this);
    this.inventory = new Inventory(this, this.content.items, {
      onTap: (id) => this.onItemTap(id),
      onLook: (id) => this.onItemLook(id),
    });
    new GameMenu(this, this.content.game.texts.confirmNew, () => this.restartNewGame());
    new HintButton(this, () => this.giveHint());
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointerup', this.onPointerUp, this);
    this.input.on('pointermove', this.onPointerMove, this);
    (window as unknown as { __game: RoomScene }).__game = this;
    this.ambient = new Ambient(this);
    this.buildRoom();
    this.refreshInventory();
    this.enterScene();
  }

  // ---------- public API (debug editor, tests) ----------
  getState(): GameState { return this.state; }
  setState(s: GameState): void { this.state = s; this.persist(); this.buildRoom(); this.refreshInventory(); }
  currentScene(): SceneDef { return this.content.scenes[this.state.scene]; }
  redrawScene(): void { this.buildRoom(); }
  isBusy(): boolean { return this.busy > 0; }
  playerPos(): Pt | null { return this.state.pos; }
  captionText(): string { return this.caption?.text ?? ''; }
  playerDepth(): number { return this.player?.depth ?? -1; }
  revealActive(): boolean { return !!this.reveal; }

  // ---------- rendering ----------
  private buildRoom(): void {
    this.roomObjects.forEach((o) => o.destroy());
    this.roomObjects = [];
    this.player = null;
    this.caption = null;
    const sc = this.currentScene();
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => { this.roomObjects.push(o); return o; };
    keep(this.add.rectangle(0, 0, W, ROOM_H, hex(sc.background)).setOrigin(0).setDepth(-3));
    const bgKey = `bg:${sc.id}`;
    const painted = !!sc.image && this.textures.exists(bgKey);
    if (painted) {
      keep(this.add.image(0, 0, bgKey).setOrigin(0).setDisplaySize(W, ROOM_H).setDepth(-2));
      for (const o of sc.occluders ?? []) {
        const maskShape = keep(this.make.graphics({}, false));
        maskShape.fillStyle(0xffffff).fillPoints(o.polygon.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
        keep(this.add.image(0, 0, bgKey).setOrigin(0).setDisplaySize(W, ROOM_H).setDepth(o.y)
          .setMask(maskShape.createGeometryMask()));
      }
    } else {
      for (const shape of sc.shapes) keep(this.poly(shape.points, shape.color).setDepth(-1));
      for (const h of visibleHotspots(sc, this.state)) if (h.draw) keep(this.poly(h.polygon, h.draw).setDepth(-1));
    }
    for (const p of (sc.props ?? []).filter((d) => evalConds(d.if, this.state))) {
      if (this.textures.exists(`prop:${p.image}`)) keep(this.add.image(p.x, p.y, `prop:${p.image}`).setOrigin(0).setDisplaySize(p.w, p.h).setDepth(p.depth ?? -1.5));
    }
    this.ambient?.build((sc.ambient ?? []).filter((d) => evalConds(d.if, this.state)), keep);
    this.actorViews.clear();
    for (const a of visibleActors(sc.actors, this.state)) this.actorViews.set(a.id, new ActorView(this, a, actorPlacement(a, this.state), keep));
    if (sc.caption) {
      this.caption = keep(this.add.text(W / 2, ROOM_H * 0.72, sc.caption, textStyle(26, PALETTE.amber)).setOrigin(0.5).setDepth(9000));
    }
    if (sc.walk && this.state.pos) {
      const p = this.content.game.player;
      const c = keep(this.add.container(this.state.pos[0], this.state.pos[1]));
      this.playerImg = null;
      if (p.sprites && this.textures.exists('pl:front')) {
        this.playerImg = this.add.image(0, 0, `pl:${this.facing.view}`).setOrigin(0.5, 1);
        this.applyFacing();
        c.add(this.playerImg);
      } else {
        const bodyH = p.height * 0.8;
        c.add(this.add.rectangle(0, 0, p.width, bodyH, hex(p.color)).setOrigin(0.5, 1).setStrokeStyle(1, 0x000000, 0.6));
        c.add(this.add.circle(0, -bodyH - p.height * 0.1, p.height * 0.1, 0xc9b49a).setStrokeStyle(1, 0x000000, 0.6));
      }
      this.player = c;
      this.updatePlayerTransform();
    }
  }

  private poly(points: Pt[], color: string): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.fillStyle(hex(color), 1);
    g.fillPoints(points.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    return g;
  }

  /** Shows the still drawing matching `facing`, scaled to the hero's height. */
  private applyFacing(): void {
    const img = this.playerImg;
    if (!img) return;
    img.setTexture(`pl:${this.facing.view}`).setFlipX(this.facing.flip);
    const h = this.content.game.player.height;
    img.setDisplaySize((img.width / img.height) * h, h);
  }

  /** Walk cycle frame for the distance walked, or a light bob for views without a cycle. */
  private animateWalk(scale: number): void {
    const img = this.playerImg;
    if (!img) return;
    const view = this.facing.view;
    const anim = this.content.game.player.walk?.[view];
    const key = `plwalk:${view}`;
    if (anim && this.textures.exists(key)) {
      const h = this.content.game.player.height;
      // Sheet frames and still drawings share the figure's scale: the frame is a bit taller (margin, bob).
      const still = this.textures.get(`pl:${view}`).getSourceImage().height || anim.frameHeight;
      const frameH = (h * anim.frameHeight) / still;
      img.setTexture(key, walkFrame(this.walkDist, h * scale, anim.frames, anim.cycle)).setFlipX(this.facing.flip);
      img.setDisplaySize((anim.frameWidth / anim.frameHeight) * frameH, frameH);
      img.y = 0;
      img.rotation = 0;
      return;
    }
    img.y = -Math.abs(Math.sin(this.walkTime / 140)) * 3;
    img.rotation = Math.sin(this.walkTime / 140) * 0.025;
  }

  private updatePlayerTransform(): void {
    if (!this.player || !this.state.pos) return;
    const [x, y] = this.state.pos;
    this.player.setPosition(x, y).setScale(scaleAt(y, this.currentScene().scale)).setDepth(y);
  }

  private refreshInventory(): void {
    if (this.selected && !this.state.inventory.includes(this.selected)) this.selected = null;
    this.inventory.refresh(this.state.inventory, this.selected);
    this.updateHint(null);
  }

  // ---------- frame update ----------
  update(t: number, dtMs: number): void {
    this.ambient?.update(t, dtMs);
    for (const [id, v] of this.actorViews) v.update(t, (this.engaged.get(id) ?? 0) > 0, this.speaking === id);
    if (!this.path.length || !this.state.pos) return;
    const sc = this.currentScene();
    let budget = (this.content.game.player.speed * scaleAt(this.state.pos[1], sc.scale) * dtMs) / 1000;
    let pos = this.state.pos;
    const [nx, ny] = this.path[0];
    const f = facingFor(nx - pos[0], ny - pos[1]);
    if (f.view !== this.facing.view || f.flip !== this.facing.flip) { this.facing = f; this.applyFacing(); }
    this.walkTime += dtMs;
    const start = pos;
    while (budget > 0 && this.path.length) {
      const [tx, ty] = this.path[0];
      const d = Math.hypot(tx - pos[0], ty - pos[1]);
      if (d <= budget) { pos = [tx, ty]; budget -= d; this.path.shift(); }
      else { pos = [pos[0] + ((tx - pos[0]) / d) * budget, pos[1] + ((ty - pos[1]) / d) * budget]; budget = 0; }
    }
    this.state = { ...this.state, pos };
    this.walkDist += Math.hypot(pos[0] - start[0], pos[1] - start[1]);
    this.animateWalk(scaleAt(pos[1], sc.scale));
    this.updatePlayerTransform();
    if (!this.path.length) {
      this.walkDist = 0;
      if (this.playerImg) { this.playerImg.y = 0; this.playerImg.rotation = 0; this.applyFacing(); }
      this.persist();
      const done = this.arrive;
      this.arrive = null;
      done?.(true);
    }
  }

  // ---------- input ----------
  private onPointerDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (over.length > 0 || this.editing) return;
    if (this.busy > 0) { this.subtitles.skip(); return; }
    if (pointer.worldY >= ROOM_H) return;
    this.press?.timer.remove();
    // The tap acts on release; held still for LONG_PRESS_MS it shows the hotspots instead.
    const press: Press = {
      x: pointer.worldX, y: pointer.worldY, touch: pointer.wasTouch, right: pointer.rightButtonDown(), long: false,
      timer: this.time.delayedCall(LONG_PRESS_MS, () => { press.long = true; this.menu.hide(); this.revealHotspots(); }),
    };
    this.press = press;
  }

  private onPointerUp(): void {
    const p = this.press;
    this.press = null;
    if (!p) return;
    p.timer.remove();
    if (p.long || this.editing || this.busy > 0) return;
    this.onTap(p.x, p.y, p.touch, p.right);
  }

  private onTap(x: number, y: number, touch: boolean, right: boolean): void {
    this.menu.hide();
    const h = this.hotspotAt(x, y);
    if (this.selected) {
      if (h) { const item = this.selected; this.selected = null; this.refreshInventory(); void this.useItemOn(item, h); }
      else void this.walkTo([x, y]);
      return;
    }
    if (h) {
      if (touch) {
        this.updateHint(null);
        this.menu.show(x, y, h.name, (v: Verb) => void this.act(v, h));
      } else {
        void this.act(right ? 'use' : 'look', h);
      }
      return;
    }
    void this.walkTo([x, y]);
  }

  /** Outlines every visible hotspot for a moment. */
  private revealHotspots(): void {
    this.reveal?.destroy();
    const g = this.add.graphics().setDepth(18000);
    for (const h of visibleHotspots(this.currentScene(), this.state)) {
      g.lineStyle(4, 0x000000, 0.5).strokePoints(h.polygon.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
      g.lineStyle(2, PALETTE.highlight, 0.95).strokePoints(h.polygon.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    }
    this.reveal = g;
    this.tweens.add({
      targets: g, alpha: 0, delay: REVEAL_MS - 400, duration: 400,
      onComplete: () => { g.destroy(); if (this.reveal === g) this.reveal = null; },
    });
  }

  private giveHint(): void {
    if (this.busy > 0 || this.editing) return;
    this.menu.hide();
    this.cancelWalk();
    const h = nextHint(this.currentScene().hints ?? [], this.state, this.hintShown);
    if (h) this.hintShown[h.id] = (this.hintShown[h.id] ?? 0) + 1;
    const text = h?.text ?? this.content.game.texts.noHint;
    if (text) void this.run([{ say: text }]);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.press && !this.press.long && Math.hypot(pointer.worldX - this.press.x, pointer.worldY - this.press.y) > LONG_PRESS_SLOP) {
      this.press.timer.remove(); // a drag: no long press, the release still taps
    }
    if (pointer.wasTouch || this.editing) return;
    this.updateHint(pointer.worldY < ROOM_H ? this.hotspotAt(pointer.worldX, pointer.worldY) : null);
  }

  private updateHint(h: HotspotDef | null): void {
    const sel = this.selected ? this.content.items.find((i) => i.id === this.selected)?.name : null;
    // "→" keeps the engine free of game text: item name → target name.
    this.hint.setText(sel ? `${sel} → ${h?.name ?? '…'}` : h?.name ?? '');
  }

  private hotspotAt(x: number, y: number): HotspotDef | null {
    const hs = visibleHotspots(this.currentScene(), this.state);
    for (let i = hs.length - 1; i >= 0; i--) if (pointInPolygon([x, y], hs[i].polygon)) return hs[i];
    return null;
  }

  private onItemTap(id: string): void {
    if (this.busy > 0 || this.editing) return;
    this.menu.hide();
    if (this.selected === null) this.selected = id;
    else if (this.selected === id) this.selected = null;
    else {
      const a = this.selected;
      this.selected = null;
      this.cancelWalk();
      this.refreshInventory();
      void this.run(resolveItemOnItem(a, id, this.state, this.content));
      return;
    }
    this.refreshInventory();
  }

  private onItemLook(id: string): void {
    if (this.busy > 0 || this.editing) return;
    this.menu.hide();
    this.cancelWalk();
    void this.run(resolveLookItem(id, this.state, this.content));
  }

  // ---------- actions ----------
  /** Stops the hero and cancels whatever action was waiting for the walk to end. */
  private cancelWalk(): void {
    if (this.path.length) {
      this.walkDist = 0;
      if (this.playerImg) { this.playerImg.y = 0; this.playerImg.rotation = 0; this.applyFacing(); }
    }
    this.path = [];
    const pending = this.arrive;
    this.arrive = null;
    pending?.(false);
  }

  private async act(verb: Verb, h: HotspotDef): Promise<void> {
    this.cancelWalk();
    if (verb === 'look') return this.run(resolveHotspot('look', h, this.state, this.content), h.id);
    if (!(await this.approach(h))) return;
    return this.run(resolveHotspot('use', h, this.state, this.content), h.id);
  }

  private async useItemOn(item: string, h: HotspotDef): Promise<void> {
    if (!(await this.approach(h))) return;
    return this.run(resolveItemOnHotspot(item, h, this.state, this.content), h.id);
  }

  private approach(h: HotspotDef): Promise<boolean> {
    const sc = this.currentScene();
    if (!sc.walk || !this.state.pos) return Promise.resolve(true);
    if (h.approach) return this.walkTo(h.approach);
    const cx = h.polygon.reduce((s, p) => s + p[0], 0) / h.polygon.length;
    const cy = h.polygon.reduce((s, p) => s + p[1], 0) / h.polygon.length;
    return this.walkTo(closestWalkablePoint([cx, cy], sc.walk));
  }

  /** Runs effects as one action (public for tests). */
  async run(effects: Effect[], hotspotId: string | null = null): Promise<void> {
    const ids = involvedActors(effects, hotspotId, this.currentScene().actors.map((a) => a.id), this.content.dialogues);
    for (const id of ids) this.engaged.set(id, (this.engaged.get(id) ?? 0) + 1);
    this.busy++;
    try { await runScript(this, effects); } finally {
      this.busy = Math.max(0, this.busy - 1);
      for (const id of ids) this.engaged.set(id, Math.max(0, (this.engaged.get(id) ?? 0) - 1));
    }
  }

  // ---------- ScriptHost ----------
  walkTo(p: Pt): Promise<boolean> {
    const sc = this.currentScene();
    this.cancelWalk();
    if (!sc.walk || !this.state.pos) return Promise.resolve(true);
    this.path = findPath(this.state.pos, p, sc.walk);
    if (!this.path.length) return Promise.resolve(false);
    return new Promise((resolve) => { this.arrive = resolve; });
  }

  say(text: string, by: string | undefined): Promise<void> {
    const sc = this.currentScene();
    if (by && by !== 'player') {
      const a = sc.actors.find((x) => x.id === by);
      if (a) {
        this.speaking = a.id;
        const at = actorPlacement(a, this.state);
        return this.subtitles.say(text, at.x, at.y - a.h - 6, a.textColor)
          .finally(() => { if (this.speaking === a.id) this.speaking = null; });
      }
      if (by !== NARRATOR) console.warn('Locuteur absent de la scène :', by);
      return this.subtitles.say(text, W / 2, ROOM_H / 2, PALETTE.amber);
    }
    const p = this.content.game.player;
    if (this.state.pos && sc.walk) {
      const s = scaleAt(this.state.pos[1], sc.scale);
      return this.subtitles.say(text, this.state.pos[0], this.state.pos[1] - p.height * s - 6, p.textColor);
    }
    return this.subtitles.say(text, W / 2, ROOM_H / 2, p.textColor);
  }

  applyState(e: Effect): void {
    this.state = applyStateEffect(e, this.state);
    this.persist();
    this.refreshInventory();
    if ('set' in e) this.buildRoom();
  }

  async gotoScene(id: string): Promise<void> {
    const target = this.content.scenes[id];
    if (!target) return;
    this.cancelWalk();
    await new Promise<void>((r) => { this.cameras.main.fadeOut(FADE_MS, 0, 0, 0); this.cameras.main.once('camerafadeoutcomplete', () => r()); });
    this.state = { ...this.state, scene: id, pos: target.walk ? [target.spawn[0], target.spawn[1]] : null };
    this.persist();
    this.buildRoom();
    this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);
    this.enterScene();
  }

  async runDialogue(id: string): Promise<void> {
    const d = this.content.dialogues[id];
    if (!d) return;
    await runScript(this, d.greeting);
    for (;;) {
      const topics = visibleTopics(d, this.state);
      if (!topics.length) return;
      const t = await this.dialogueBox.choose(topics);
      await runScript(this, t.do);
      if (t.end) return;
    }
  }

  playCutscene(id: string): Promise<void> {
    if (!this.content.cutscenes?.[id]) return Promise.resolve();
    this.cancelWalk();
    this.menu.hide();
    return new Promise((resolve) => {
      this.onResume = () => {
        this.onResume = null;
        this.cameras.main.fadeIn(FADE_MS, 0, 0, 0);
        resolve();
      };
      this.events.once('resume', this.onResume);
      this.scene.launch('cutscene', { id, resume: this.scene.key });
      this.scene.pause();
    });
  }

  private enterScene(): void {
    const r = pickReaction(this.currentScene().onEnter, this.state);
    if (r) void this.run(r.do);
  }

  private persist(): void { saveGame(this.state); }

  /** Public for tests. Also ends a flashback being played. */
  restartNewGame(): void {
    if (this.scene.isActive('cutscene') || this.scene.isPaused('cutscene')) this.scene.stop('cutscene');
    if (this.onResume) { this.events.off('resume', this.onResume); this.onResume = null; }
    // No save left: create() starts a new game, introduction included.
    clearSave();
    this.scene.restart();
  }
}

