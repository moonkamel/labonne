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

/**
 * Frame of a walk cycle after walking `distance` screen pixels, for a character
 * drawn `height` pixels tall whose full cycle (two steps) covers `cycle` × height.
 * Tied to distance rather than time so the feet do not slide.
 */
export function walkFrame(distance: number, height: number, frames: number, cycle: number): number {
  const stride = Math.max(1e-6, height * cycle);
  const phase = (((distance % stride) + stride) % stride) / stride;
  return Math.min(frames - 1, Math.floor(phase * frames));
}
