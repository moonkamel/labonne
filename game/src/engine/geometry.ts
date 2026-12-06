import type { Pt, WalkArea } from './types';

export function pointInPolygon(p: Pt, poly: Pt[]): boolean {
  const [x, y] = p;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function isWalkable(p: Pt, walk: WalkArea): boolean {
  return pointInPolygon(p, walk.polygon) && !walk.holes.some((h) => pointInPolygon(p, h));
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** All edges of the walk area (outer polygon and holes). */
export function edges(walk: WalkArea): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (const poly of [walk.polygon, ...walk.holes]) {
    for (let i = 0; i < poly.length; i++) out.push([poly[i], poly[(i + 1) % poly.length]]);
  }
  return out;
}

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

/** True when segments ab and cd cross at a single interior point. */
export function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export function closestPointOnSegment(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return [a[0], a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return [a[0] + t * dx, a[1] + t * dy];
}

const NUDGE = 0.5;

/** p itself if walkable, otherwise the nearest point of the boundary, nudged inside. */
export function closestWalkablePoint(p: Pt, walk: WalkArea): Pt {
  if (isWalkable(p, walk)) return p;
  const candidates = edges(walk)
    .map(([a, b]) => ({ a, b, q: closestPointOnSegment(p, a, b) }))
    .sort((m, n) => dist(p, m.q) - dist(p, n.q));
  for (const { a, b, q } of candidates) {
    const len = dist(a, b) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    for (const s of [NUDGE, -NUDGE, 2, -2]) {
      const c: Pt = [q[0] + nx * s, q[1] + ny * s];
      if (isWalkable(c, walk)) return c;
    }
  }
  return p;
}
