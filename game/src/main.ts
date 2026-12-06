import Phaser from 'phaser';
import { RoomScene } from './scenes/RoomScene';
import { content } from './content';

const rotate = document.getElementById('rotate');
if (rotate) {
  rotate.textContent = content.game.texts.rotate;
  rotate.classList.add('active');
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 640,
  height: 400,
  backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  scene: [RoomScene],
});
