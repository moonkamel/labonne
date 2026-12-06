export type View = 'front' | 'side' | 'back';
export interface Facing { view: View; flip: boolean }

/**
 * Which drawing of a character to show for a movement (dx, dy) in screen pixels.
 * Depth on screen is compressed, so vertical movement weighs 1.5×.
 */
export function facingFor(dx: number, dy: number): Facing {
  if (dx === 0 && dy === 0) return { view: 'front', flip: false };
  if (Math.abs(dy) * 1.5 > Math.abs(dx)) return { view: dy < 0 ? 'back' : 'front', flip: false };
  return { view: 'side', flip: dx < 0 };
}
