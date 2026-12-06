import Phaser from 'phaser';
import { W, PALETTE } from './style';

/** ≡ button in the top-right corner: new game (with confirmation). */
export class GameMenu {
  constructor(scene: Phaser.Scene, confirmText: string, onNewGame: () => void) {
    const c = scene.add.container(W - 24, 24).setDepth(19000);
    const bg = scene.add.rectangle(0, 0, 40, 40, PALETTE.panel, 0.75).setStrokeStyle(1, PALETTE.panelEdge);
    const g = scene.add.graphics();
    g.fillStyle(0xd9b36c, 1);
    for (const y of [-8, 0, 8]) g.fillRect(-10, y - 1.5, 20, 3);
    c.add([bg, g]);
    c.setSize(44, 44).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      if (window.confirm(confirmText)) onNewGame();
    });
  }
}
