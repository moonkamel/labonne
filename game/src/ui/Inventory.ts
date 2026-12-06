import Phaser from 'phaser';
import type { ItemDef } from '../engine/types';
import { H, ROOM_H, W, PALETTE, hex, textStyle } from './style';

const SLOT = 52;
const GAP = 6;
const LONG_PRESS_MS = 450;

export interface InventoryHandlers {
  onTap(item: string): void;
  onLook(item: string): void;
}

/** Inventory bar at the bottom of the screen. */
export class Inventory {
  private slots: Phaser.GameObjects.Container[] = [];

  constructor(private scene: Phaser.Scene, private items: ItemDef[], private handlers: InventoryHandlers) {
    scene.add.rectangle(0, ROOM_H, W, H - ROOM_H, PALETTE.panel).setOrigin(0).setDepth(15000);
    scene.add.rectangle(0, ROOM_H, W, 2, PALETTE.panelEdge).setOrigin(0).setDepth(15000);
  }

  refresh(inventory: string[], selected: string | null): void {
    this.slots.forEach((s) => s.destroy());
    this.slots = [];
    const max = Math.floor((W - GAP) / (SLOT + GAP));
    for (let i = 0; i < max; i++) {
      const x = GAP + 2 + i * (SLOT + GAP);
      const y = ROOM_H + (H - ROOM_H - SLOT) / 2 + 1;
      const id = inventory[i];
      const c = this.scene.add.container(x, y).setDepth(15001);
      const isSel = id !== undefined && id === selected;
      const bg = this.scene.add.rectangle(0, 0, SLOT, SLOT, 0x141a26).setOrigin(0)
        .setStrokeStyle(isSel ? 3 : 1, isSel ? PALETTE.highlight : PALETTE.panelEdge);
      c.add(bg);
      if (id !== undefined) {
        const def = this.items.find((it) => it.id === id);
        if (def?.icon && this.scene.textures.exists(`item:${id}`)) {
          c.add(this.scene.add.image(SLOT / 2, SLOT / 2, `item:${id}`).setDisplaySize(SLOT - 6, SLOT - 6));
        } else {
          c.add(this.scene.add.rectangle(SLOT / 2, 20, 26, 26, hex(def?.color ?? '#888888')).setStrokeStyle(1, 0x000000));
          const label = (def?.name ?? id).split(' ')[0];
          c.add(this.scene.add.text(SLOT / 2, SLOT - 4, label, textStyle(10, '#c8c2b0', { strokeThickness: 2 })).setOrigin(0.5, 1));
        }
        bg.setInteractive({ useHandCursor: true });
        this.bindPress(bg, id);
      }
      this.slots.push(c);
    }
  }

  private bindPress(c: Phaser.GameObjects.Rectangle, id: string): void {
    let timer: Phaser.Time.TimerEvent | null = null;
    let consumed = false;
    c.on('pointerdown', (p: Phaser.Input.Pointer) => {
      consumed = false;
      if (p.rightButtonDown()) { consumed = true; this.handlers.onLook(id); return; }
      timer = this.scene.time.delayedCall(LONG_PRESS_MS, () => { consumed = true; this.handlers.onLook(id); });
    });
    const release = (fire: boolean) => {
      timer?.remove();
      timer = null;
      if (fire && !consumed) { consumed = true; this.handlers.onTap(id); }
    };
    c.on('pointerup', () => release(true));
    c.on('pointerout', () => release(false));
  }
}
