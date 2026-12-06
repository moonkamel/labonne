/**
 * Light intensity in [1 - amount, 1] at time `t` (ms): a slow breathing plus an
 * irregular flutter, different for each `seed` so lamps do not flicker together.
 */
export function flicker(t: number, seed: number, amount: number): number {
  if (amount <= 0) return 1;
  const s = seed * 12.9898;
  const n =
    0.5 * Math.sin(t / 900 + s) +
    0.3 * Math.sin(t / 233 + s * 1.7) +
    0.2 * Math.sin(t / 71 + s * 3.1);
  // n in [-1, 1] -> [0, 1]
  return 1 - amount * ((n + 1) / 2);
}

/** True during the first `duty` fraction of each `period` (ms), e.g. a blinking diode. */
export function pulse(t: number, period: number, duty: number): boolean {
  return ((t % period) + period) % period < period * duty;
}
