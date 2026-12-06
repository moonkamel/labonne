import Phaser from 'phaser';
import type { DialogueTopic } from '../engine/types';
import { ROOM_H, W, PALETTE, textStyle } from './style';

const ROW = 40;

/** List of dialogue topics; resolves with the chosen one. */
export class DialogueBox {
  private root: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(18000).setVisible(false);
  }

  choose(topics: DialogueTopic[]): Promise<DialogueTopic> {
    this.root.removeAll(true);
    const h = topics.length * ROW + 8;
    const top = ROOM_H - h;
    this.root.add(this.scene.add.rectangle(0, top, W, h, PALETTE.panel, 0.94).setOrigin(0).setStrokeStyle(1, PALETTE.panelEdge));
    return new Promise((resolve) => {
      topics.forEach((t, i) => {
        const y = top + 4 + i * ROW;
        const row = this.scene.add.container(0, y);
        const bg = this.scene.add.rectangle(8, 2, W - 16, ROW - 4, 0x1a2232, 0).setOrigin(0);
        const txt = this.scene.add.text(24, ROW / 2, `▸ ${t.label}`, textStyle(16, PALETTE.amber)).setOrigin(0, 0.5);
        row.add([bg, txt]);
        row.setSize(W, ROW).setInteractive(new Phaser.Geom.Rectangle(0, 0, W, ROW), Phaser.Geom.Rectangle.Contains);
        row.on('pointerover', () => bg.setFillStyle(0x1a2232, 1));
        row.on('pointerout', () => bg.setFillStyle(0x1a2232, 0));
        row.on('pointerup', () => {
          this.root.setVisible(false);
          this.root.removeAll(true);
          resolve(t);
        });
        this.root.add(row);
      });
      this.root.setVisible(true);
    });
  }

  get visible(): boolean { return this.root.visible; }
}
