import Phaser from 'phaser';

export const ROOM_H = 336;
export const W = 640;
export const H = 400;
export const FONT = 'Georgia, "Times New Roman", serif';
export const TEXT_RES = Math.min(4, Math.max(2, Math.ceil(window.devicePixelRatio * 1.5)));

export const PALETTE = {
  amber: '#d9b36c',
  ink: '#05070c',
  panel: 0x0b0f18,
  panelEdge: 0x2a3242,
  highlight: 0xd9b36c,
};

export function hex(c: string): number {
  return Phaser.Display.Color.HexStringToColor(c).color;
}

export function textStyle(size: number, color = '#e8e2d0', extra: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: 4, resolution: TEXT_RES, ...extra };
}
