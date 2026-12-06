import Phaser from 'phaser';
import { ROOM_H, W, PALETTE, textStyle } from './style';

export type Verb = 'look' | 'use';

/** Touch menu with two icons (eye / hand) next to the finger. */
export class ActionMenu {
  private root: Phaser.GameObjects.Container;
  private label: Phaser.GameObjects.Text;
  private onPick: ((v: Verb) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(20000).setVisible(false);
    this.label = scene.add.text(0, -36, '', textStyle(14, PALETTE.amber)).setOrigin(0.5, 1);
    this.root.add(this.label);
    this.root.add(this.button(scene, -28, 'look'));
    this.root.add(this.button(scene, 28, 'use'));
  }

  private button(scene: Phaser.Scene, x: number, verb: Verb): Phaser.GameObjects.Container {
    const c = scene.add.container(x, 0);
    const bg = scene.add.circle(0, 0, 23, PALETTE.panel, 0.92).setStrokeStyle(2, PALETTE.highlight);
    const g = scene.add.graphics();
    g.fillStyle(0xd9b36c, 1);
    g.lineStyle(2, 0xd9b36c, 1);
    if (verb === 'look') {
      g.strokeEllipse(0, 0, 30, 16);
      g.fillCircle(0, 0, 5);
    } else {
      g.fillRoundedRect(-9, -2, 18, 14, 3);
      for (let i = 0; i < 4; i++) g.fillRoundedRect(-9 + i * 4.7, -13, 3.6, 13, 1.5);
      g.fillRoundedRect(-15, 0, 8, 4, 2);
    }
    c.add([bg, g]);
    c.setSize(48, 48).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      const pick = this.onPick;
      this.hide();
      pick?.(verb);
    });
    return c;
  }

  get visible(): boolean { return this.root.visible; }

  show(x: number, y: number, name: string, onPick: (v: Verb) => void): void {
    this.onPick = onPick;
    this.label.setText(name);
    const mx = Phaser.Math.Clamp(x, 56, W - 56);
    const my = Phaser.Math.Clamp(y - 44, 64, ROOM_H - 28);
    this.root.setPosition(mx, my).setVisible(true);
  }

  hide(): void {
    this.onPick = null;
    this.root.setVisible(false);
  }
}
