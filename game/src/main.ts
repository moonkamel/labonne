import Phaser from 'phaser';

class Hello extends Phaser.Scene {
  create() {
    this.add.rectangle(320, 200, 200, 80, 0x2a3550);
    this.add.text(320, 200, 'OK', { color: '#d9b36c', fontSize: '24px' }).setOrigin(0.5);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 640,
  height: 400,
  backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Hello],
});
