import Phaser from 'phaser';
import { ROOM_H, W, textStyle } from './style';

/** One subtitle line at a time, above the speaker. Tap to skip. */
export class Subtitles {
  private text: Phaser.GameObjects.Text;
  private finish: (() => void) | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;

  constructor(private scene: Phaser.Scene) {
    this.text = scene.add.text(0, 0, '', textStyle(15, '#e8e2d0', { align: 'center', wordWrap: { width: 300 } }))
      .setOrigin(0.5, 1).setDepth(10000).setVisible(false);
  }

  get active(): boolean { return this.finish !== null; }

  say(line: string, x: number, y: number, color: string): Promise<void> {
    this.skip();
    this.text.setText(line).setColor(color).setVisible(true);
    const hw = this.text.width / 2;
    const tx = Phaser.Math.Clamp(x, hw + 6, W - hw - 6);
    const ty = Phaser.Math.Clamp(y, this.text.height + 6, ROOM_H - 6);
    this.text.setPosition(tx, ty);
    return new Promise((resolve) => {
      this.finish = () => {
        this.finish = null;
        this.timer?.remove();
        this.timer = null;
        this.text.setVisible(false);
        resolve();
      };
      this.timer = this.scene.time.delayedCall(Math.max(1500, line.length * 60), () => this.finish?.());
    });
  }

  skip(): void { this.finish?.(); }
}
