import Phaser from 'phaser';
import type { AmbientDef, Pt } from '../engine/types';
import { flicker, pulse } from '../engine/ambient';
import { hex } from '../ui/style';

type Keep = <T extends Phaser.GameObjects.GameObject>(o: T) => T;

interface Drop { x: number; y: number; len: number; speed: number }
interface Rain { g: Phaser.GameObjects.Graphics; drops: Drop[]; box: Phaser.Geom.Rectangle; color: number }
interface Glow { img: Phaser.GameObjects.Image; seed: number; amount: number; base: number }
interface Blink { objs: Phaser.GameObjects.Image[]; period: number; duty: number; phase: number }
interface Breath { img: Phaser.GameObjects.Image; base: number; phase: number }

const GLOW_TEX = 'fx:glow';
const DOT_TEX = 'fx:dot';

/** Draws and animates a scene's ambient effects; rebuilt with the room. */
export class Ambient {
  private rains: Rain[] = [];
  private glows: Glow[] = [];
  private blinks: Blink[] = [];
  private breaths: Breath[] = [];

  constructor(private scene: Phaser.Scene) {
    Ambient.makeTextures(scene);
  }

  private static makeTextures(scene: Phaser.Scene): void {
    if (!scene.textures.exists(GLOW_TEX)) {
      const size = 128;
      const tex = scene.textures.createCanvas(GLOW_TEX, size, size);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        tex.refresh();
      }
    }
    if (!scene.textures.exists(DOT_TEX)) {
      const g = scene.make.graphics({}, false);
      g.fillStyle(0xffffff).fillCircle(8, 8, 8);
      g.generateTexture(DOT_TEX, 16, 16);
      g.destroy();
    }
  }

  clear(): void {
    this.rains = [];
    this.glows = [];
    this.blinks = [];
    this.breaths = [];
  }

  build(defs: AmbientDef[], keep: Keep): void {
    this.clear();
    defs.forEach((d, i) => {
      if (d.type === 'rain') this.addRain(d.polygon, d.density ?? 70, d.color ?? '#9fb6d8', keep);
      else if (d.type === 'glow') {
        const img = keep(this.scene.add.image(d.x, d.y, GLOW_TEX).setTint(hex(d.color))
          .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(d.r * 2, d.r * 2).setDepth(d.depth ?? -1));
        this.glows.push({ img, seed: i + 1, amount: d.flicker ?? 0.25, base: 0.6 });
      } else if (d.type === 'smoke') {
        keep(this.scene.add.particles(d.x, d.y, DOT_TEX, {
          speedY: { min: -12, max: -6 }, speedX: { min: -3, max: 3 },
          scale: { start: 0.15, end: 0.9 }, alpha: { start: 0.22, end: 0 },
          lifespan: 3500, frequency: 260, tint: hex(d.color ?? '#b9b2a8'),
        }).setDepth(d.y + 1));
      } else if (d.type === 'blink') {
        const depth = d.depth ?? 9000;
        const core = keep(this.scene.add.image(d.x, d.y, DOT_TEX).setTint(hex(d.color))
          .setDisplaySize(d.r * 2, d.r * 2).setDepth(depth));
        const halo = keep(this.scene.add.image(d.x, d.y, GLOW_TEX).setTint(hex(d.color))
          .setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(d.r * 10, d.r * 10).setDepth(depth));
        this.blinks.push({ objs: [core, halo], period: d.period, duty: d.duty ?? 0.15, phase: i * 397 });
      }
    });
  }

  /** Subtle idle breathing for a character drawing. */
  breathe(img: Phaser.GameObjects.Image): void {
    this.breaths.push({ img, base: img.scaleY, phase: Math.random() * 6.28 });
  }

  private addRain(polygon: Pt[], density: number, color: string, keep: Keep): void {
    const pts = polygon.map(([x, y]) => new Phaser.Math.Vector2(x, y));
    const maskShape = keep(this.scene.make.graphics({}, false));
    maskShape.fillStyle(0xffffff).fillPoints(pts, true);
    const g = keep(this.scene.add.graphics().setDepth(-1.5).setMask(maskShape.createGeometryMask()));
    const box = Phaser.Geom.Rectangle.FromPoints(pts);
    const drops: Drop[] = [];
    for (let i = 0; i < density; i++) {
      drops.push({
        x: box.x + Math.random() * box.width,
        y: box.y + Math.random() * box.height,
        len: 4 + Math.random() * 7,
        speed: 220 + Math.random() * 160,
      });
    }
    this.rains.push({ g, drops, box, color: hex(color) });
  }

  update(t: number, dtMs: number): void {
    const dt = dtMs / 1000;
    for (const r of this.rains) {
      r.g.clear();
      r.g.lineStyle(1, r.color, 0.45);
      for (const d of r.drops) {
        d.y += d.speed * dt;
        d.x -= d.speed * dt * 0.12;
        if (d.y > r.box.bottom || d.x < r.box.x) {
          d.y = r.box.y - Math.random() * 20;
          d.x = r.box.x + Math.random() * (r.box.width + 20);
        }
        r.g.lineBetween(d.x, d.y, d.x - d.len * 0.12, d.y + d.len);
      }
    }
    for (const gl of this.glows) gl.img.setAlpha(gl.base * flicker(t, gl.seed, gl.amount));
    for (const b of this.blinks) {
      const on = pulse(t + b.phase, b.period, b.duty);
      b.objs.forEach((o) => o.setVisible(on));
    }
    for (const br of this.breaths) br.img.scaleY = br.base * (1 + 0.012 * Math.sin(t / 700 + br.phase));
  }
}
