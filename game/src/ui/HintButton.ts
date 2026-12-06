import Phaser from 'phaser';
import { W, PALETTE, textStyle } from './style';

/** « ? » button left of the game menu: asks for the next hint. */
export class HintButton {
  constructor(scene: Phaser.Scene, onTap: () => void) {
    const c = scene.add.container(W - 72, 24).setDepth(19000);
    const bg = scene.add.rectangle(0, 0, 40, 40, PALETTE.panel, 0.75).setStrokeStyle(1, PALETTE.panelEdge);
    const q = scene.add.text(0, 1, '?', textStyle(24, PALETTE.amber, { strokeThickness: 0 })).setOrigin(0.5);
    c.add([bg, q]);
    c.setSize(44, 44).setInteractive({ useHandCursor: true });
    c.on('pointerup', onTap);
  }
}
