import Phaser from 'phaser';
import type { ActorDef } from '../engine/types';
import { idleFrame } from '../engine/actors';
import { hex } from '../ui/style';

type Keep = <T extends Phaser.GameObjects.GameObject>(o: T) => T;

/** Height of a character's figure in its drawings (still sprite and idle frames are cut to this). */
const FIGURE_PX = 300;

/**
 * A character of the room: plays its idle loop until the hero interacts with it,
 * then holds its resting frame, breathing, and nodding while it speaks.
 */
export class ActorView {
  private img: Phaser.GameObjects.Image | null = null;
  private baseScaleY = 1;
  private phase = Math.random() * 6.28;

  constructor(scene: Phaser.Scene, private a: ActorDef, at: { x: number; y: number }, keep: Keep) {
    const c = keep(scene.add.container(at.x, at.y).setDepth(at.y));
    const idleKey = `actorIdle:${a.id}`;
    const stillKey = `actor:${a.id}`;
    if (a.idle && scene.textures.exists(idleKey)) {
      const frameH = (a.h * a.idle.frameHeight) / FIGURE_PX;
      this.img = scene.add.image(0, 0, idleKey, a.idle.rest ?? 0).setOrigin(0.5, 1);
      this.img.setDisplaySize((a.idle.frameWidth / a.idle.frameHeight) * frameH, frameH);
    } else if (a.sprite && scene.textures.exists(stillKey)) {
      this.img = scene.add.image(0, 0, stillKey).setOrigin(0.5, 1);
      this.img.setDisplaySize((this.img.width / this.img.height) * a.h, a.h);
    }
    if (this.img) {
      this.img.setFlipX(!!a.flip);
      this.baseScaleY = this.img.scaleY;
      c.add(this.img);
      return;
    }
    c.add(scene.add.rectangle(0, 0, a.w, a.h * 0.78, hex(a.color)).setOrigin(0.5, 1));
    c.add(scene.add.circle(0, -a.h * 0.78 - a.h * 0.11, a.h * 0.11, hex(a.color)).setStrokeStyle(1, 0x000000, 0.5));
  }

  update(t: number, engaged: boolean, speaking: boolean): void {
    const img = this.img;
    if (!img) return;
    const idle = this.a.idle;
    if (idle && img.texture.key === `actorIdle:${this.a.id}`) {
      img.setFrame(engaged ? (idle.rest ?? 0) : idleFrame(t + this.phase * 1000, idle.frames, idle.fps, !!idle.pingpong));
    }
    const breath = 1 + 0.01 * Math.sin(t / 700 + this.phase);
    const nod = speaking ? 0.015 * Math.abs(Math.sin(t / 110)) : 0;
    img.scaleY = this.baseScaleY * (breath + nod);
  }
}
