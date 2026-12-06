import Phaser from 'phaser';
import { content } from '../content';
import type { CutShot, CutsceneDef } from '../engine/types';
import { cameraAt, coverRect, cuesBetween, cutsceneLength, dimAt, glowAlive, lineAt, shotAt } from '../engine/cutscene';
import { flicker } from '../engine/ambient';
import { Ambient } from './Ambient';
import { H, W, PALETTE, hex, textStyle } from '../ui/style';

/** The picture is 16:9 between two black bars. */
const VIEW_H = 360;
const TOP = (H - VIEW_H) / 2;
const GLOW_TEX = 'fx:glow';

const url = (p: string) => import.meta.env.BASE_URL + p;
const key = (p: string) => `cut:${p}`;

interface Drop { x: number; y: number; len: number; speed: number }

/** Plays a cutscene described in data/cutscenes: shots (stills moved by a camera, or video clips), voices, sounds and subtitles. */
export class CutsceneScene extends Phaser.Scene {
  private def!: CutsceneDef;
  private next = 'room';
  /** Scene paused under this one (flashback): it is resumed at the end instead of starting `next`. */
  private resumeKey: string | null = null;
  private t = 0;
  private started = false;
  private finished = false;
  private shotIndex = -1;
  private picture: Phaser.GameObjects.Image | Phaser.GameObjects.Video | null = null;
  private glows: { img: Phaser.GameObjects.Image; seed: number; amount: number; x: number; y: number; r: number; until?: number }[] = [];
  private rain!: Phaser.GameObjects.Graphics;
  private drops: Drop[] = [];
  private shade!: Phaser.GameObjects.Rectangle;
  private black!: Phaser.GameObjects.Rectangle;
  private subtitle!: Phaser.GameObjects.Text;
  private sounds = new Map<string, Phaser.Sound.BaseSound>();

  constructor() { super('cutscene'); }

  init(data: { id: string; next?: string; resume?: string }): void {
    this.def = content.cutscenes![data.id];
    this.next = data.next ?? 'room';
    this.resumeKey = data.resume ?? null;
    this.t = 0;
    this.started = false;
    this.finished = false;
    this.shotIndex = -1;
    this.picture = null;
    this.glows = [];
    this.sounds.clear();
  }

  preload(): void {
    const texts = content.game.texts;
    const label = this.add.text(W / 2, H / 2, texts.loading ?? '', textStyle(16, PALETTE.amber)).setOrigin(0.5);
    this.load.on('progress', (p: number) => label.setText(`${texts.loading ?? ''} ${Math.round(p * 100)} %`));
    this.load.once('complete', () => label.destroy());
    for (const s of this.def.shots) {
      if (s.image && !this.textures.exists(key(s.image))) this.load.image(key(s.image), url(s.image));
      if (s.video && !this.cache.video.exists(key(s.video))) this.load.video(key(s.video), url(s.video), true);
    }
    for (const c of this.def.cues) {
      const a = c.say?.audio ?? c.sound;
      if (a && !this.cache.audio.exists(key(a))) this.load.audio(key(a), url(a));
    }
  }

  create(): void {
    (window as unknown as { __cutscene: CutsceneScene }).__cutscene = this;
    Ambient.makeTextures(this);
    this.cameras.main.setBackgroundColor('#000000');
    this.rain = this.add.graphics().setDepth(10);
    this.drops = Array.from({ length: 140 }, () => this.newDrop(true));
    this.shade = this.add.rectangle(0, TOP, W, VIEW_H, 0x000000).setOrigin(0).setAlpha(0).setDepth(20);
    this.black = this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0).setDepth(30);
    this.add.rectangle(0, 0, W, TOP, 0x000000).setOrigin(0).setDepth(40);
    this.add.rectangle(0, TOP + VIEW_H, W, TOP, 0x000000).setOrigin(0).setDepth(40);
    this.subtitle = this.add.text(W / 2, H - 10, '', textStyle(16, '#e8e2d0', { align: 'center', wordWrap: { width: W - 60 } }))
      .setOrigin(0.5, 1).setDepth(50);
    const texts = content.game.texts;
    const begin = () => {
      this.started = true;
      const skip = this.add.text(W - 10, 6, texts.skip ?? '»', textStyle(15, PALETTE.amber))
        .setOrigin(1, 0).setDepth(60).setPadding(10, 6, 4, 6).setInteractive({ useHandCursor: true });
      skip.on('pointerdown', () => this.skip());
    };
    if (this.resumeKey) {
      // In-game flashback: sound is already unlocked, no tap screen.
      begin();
    } else {
      const start = this.add.text(W / 2, H / 2, texts.tapToStart ?? '', textStyle(18, PALETTE.amber)).setOrigin(0.5).setDepth(60);
      this.tweens.add({ targets: start, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      this.input.once('pointerdown', () => { start.destroy(); begin(); });
    }
    this.events.once('shutdown', () => this.stopAll(0));
  }

  isActive(): boolean { return this.scene.isActive() && !this.finished; }
  /** Starts at once (tests) or jumps to the end. */
  skip(): void { this.finish(); }

  update(_time: number, delta: number): void {
    if (!this.started || this.finished) return;
    const prev = this.t;
    this.t += Math.min(delta, 100);
    for (const c of cuesBetween(this.def, prev === 0 ? -1 : prev, this.t)) {
      if (c.say?.audio) this.play(c.say.audio, false, c.volume ?? 1);
      if (c.sound) this.play(c.sound, !!c.loop, c.volume ?? 1);
      if (c.stop) this.stop(c.stop, c.fade ?? 0);
    }
    const at = shotAt(this.def, this.t);
    if (!at) { this.finish(); return; }
    const shot = this.def.shots[at.index];
    if (at.index !== this.shotIndex) this.showShot(at.index);
    this.drawShot(shot, at.local);
    const line = lineAt(this.def, this.t);
    this.subtitle.setText(line ? line.text : '').setColor(line ? this.def.speakers[line.by].color : '#ffffff');
  }

  private showShot(i: number): void {
    this.shotIndex = i;
    this.picture?.destroy();
    this.glows.forEach((g) => g.img.destroy());
    const s = this.def.shots[i];
    this.black.setFillStyle(hex(s.fadeColor ?? '#000000'));
    this.cameras.main.postFX?.clear();
    if (s.video) {
      const v = this.add.video(0, 0, key(s.video)).setOrigin(0).setDepth(0);
      v.setMute(true);
      v.play(false);
      this.picture = v;
    } else {
      this.picture = this.add.image(0, 0, key(s.image!)).setOrigin(0).setDepth(0);
    }
    if (s.tone === 'memory') {
      // Warm, faded memory (WebGL only; plain picture otherwise).
      const cm = this.picture.postFX?.addColorMatrix();
      cm?.sepia();
      cm?.saturate(-0.25, true);
      cm?.brightness(1.08, true);
      this.cameras.main.postFX?.addVignette(0.5, 0.5, 0.95, 0.45);
    }
    this.glows = (s.glows ?? []).map((g, k) => ({
      img: this.add.image(0, 0, GLOW_TEX).setTint(hex(g.color)).setBlendMode(Phaser.BlendModes.ADD).setDepth(5),
      seed: i * 10 + k + 1, amount: g.flicker ?? 0.5, x: g.x, y: g.y, r: g.r, until: g.until,
    }));
  }

  private drawShot(s: CutShot, local: number): void {
    const pic = this.picture!;
    const iw = pic instanceof Phaser.GameObjects.Video ? (pic.video?.videoWidth || 960) : pic.width;
    const ih = pic instanceof Phaser.GameObjects.Video ? (pic.video?.videoHeight || 540) : pic.height;
    const r = coverRect(iw, ih, W, VIEW_H, cameraAt(s, local));
    const k = s.shake ? s.shake * W : 0;
    const dx = k ? (Math.random() - 0.5) * k : 0;
    const dy = k ? (Math.random() - 0.5) * k : 0;
    pic.setPosition(r.x + dx, TOP + r.y + dy).setScale(r.scale);
    for (const g of this.glows) {
      g.img.setPosition(r.x + dx + g.x * iw * r.scale, TOP + r.y + dy + g.y * ih * r.scale)
        .setDisplaySize(g.r * iw * r.scale * 2, g.r * iw * r.scale * 2)
        .setAlpha(glowAlive(g, local) ? 0.7 * flicker(this.t, g.seed, g.amount) : 0);
    }
    this.shade.setAlpha(Math.max(s.flicker ? 1 - flicker(this.t, this.shotIndex + 7, s.flicker) : 0, dimAt(s, local)));
    let fade = 0;
    if (s.fadeIn && local < s.fadeIn) fade = 1 - local / s.fadeIn;
    if (s.fadeOut && local > s.duration - s.fadeOut) fade = Math.max(fade, 1 - (s.duration - local) / s.fadeOut);
    this.black.setAlpha(fade);
    this.drawRain(!!s.rain);
  }

  private newDrop(anywhere: boolean): Drop {
    return { x: Math.random() * (W + 80), y: anywhere ? TOP + Math.random() * VIEW_H : TOP - 20, len: 10 + Math.random() * 18, speed: 9 + Math.random() * 7 };
  }

  private drawRain(on: boolean): void {
    this.rain.clear();
    if (!on) return;
    this.rain.lineStyle(1, 0xa9c2e6, 0.35);
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.y += d.speed;
      d.x -= d.speed * 0.18;
      if (d.y > TOP + VIEW_H) this.drops[i] = this.newDrop(false);
      this.rain.lineBetween(d.x, d.y, d.x + d.len * 0.18, d.y - d.len);
    }
  }

  private play(path: string, loop: boolean, volume: number): void {
    if (!this.cache.audio.exists(key(path))) return;
    this.sounds.get(path)?.destroy();
    const snd = this.sound.add(key(path), { loop, volume });
    snd.play();
    this.sounds.set(path, snd);
  }

  private stop(path: string, fade: number): void {
    const snd = this.sounds.get(path);
    if (!snd) return;
    this.sounds.delete(path);
    if (fade > 0) this.tweens.add({ targets: snd, volume: 0, duration: fade, onComplete: () => snd.destroy() });
    else snd.destroy();
  }

  private stopAll(fade: number): void {
    for (const p of [...this.sounds.keys()]) this.stop(p, fade);
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.stopAll(0);
    this.subtitle.setText('');
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (this.resumeKey) { this.scene.resume(this.resumeKey); this.scene.stop(); }
      else this.scene.start(this.next);
    });
  }

  /** Total length in ms (debug / tests). */
  length(): number { return cutsceneLength(this.def); }
}
