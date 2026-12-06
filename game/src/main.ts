import Phaser from 'phaser';
import { RoomScene } from './scenes/RoomScene';
import { CutsceneScene } from './scenes/CutsceneScene';
import { content } from './content';
import { DebugEditor } from './debug/DebugEditor';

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
  scene: [RoomScene, CutsceneScene],
});

if (new URLSearchParams(location.search).get('debug') === '1') {
  const start = () => {
    const room = (window as unknown as { __game?: RoomScene }).__game;
    if (room) new DebugEditor(room);
    else requestAnimationFrame(start);
  };
  start();
}
