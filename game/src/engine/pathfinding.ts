import type { Pt, SceneScale, WalkArea } from './types';
import { closestWalkablePoint, dist, edges, isWalkable, segmentsCross } from './geometry';

const NUDGE = 0.5;

/** Corner nodes: every vertex, pushed slightly into the walkable area. */
function cornerNodes(walk: WalkArea): Pt[] {
  const nodes: Pt[] = [];
  for (const poly of [walk.polygon, ...walk.holes]) {
    for (let i = 0; i < poly.length; i++) {
      const v = poly[i];
      const a = poly[(i + poly.length - 1) % poly.length];
      const b = poly[(i + 1) % poly.length];
      const la = dist(a, v) || 1;
      const lb = dist(b, v) || 1;
      let dx = (a[0] - v[0]) / la + (b[0] - v[0]) / lb;
      let dy = (a[1] - v[1]) / la + (b[1] - v[1]) / lb;
      let len = Math.hypot(dx, dy);
      if (len < 1e-9) { dx = -(b[1] - v[1]) / lb; dy = (b[0] - v[0]) / lb; len = 1; }
      dx /= len; dy /= len;
      for (const s of [NUDGE, -NUDGE]) {
        const c: Pt = [v[0] + dx * s, v[1] + dy * s];
        if (isWalkable(c, walk)) { nodes.push(c); break; }
      }
    }
  }
  return nodes;
}

export function segmentClear(a: Pt, b: Pt, walk: WalkArea): boolean {
  for (const [c, d] of edges(walk)) if (segmentsCross(a, b, c, d)) return false;
  for (const t of [0.25, 0.5, 0.75]) {
    if (!isWalkable([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], walk)) return false;
  }
  return true;
}

/**
 * Shortest path inside the walk area. Returns the waypoints after `from`,
 * ending at `to` (clamped to the nearest walkable point). Empty if unreachable.
 */
export function findPath(from: Pt, to: Pt, walk: WalkArea): Pt[] {
  const start = closestWalkablePoint(from, walk);
  const goal = closestWalkablePoint(to, walk);
  if (segmentClear(start, goal, walk)) return [goal];

  const nodes: Pt[] = [start, goal, ...cornerNodes(walk)];
  const n = nodes.length;
  const g = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const closed = new Array(n).fill(false);
  g[0] = 0;
  for (;;) {
    let cur = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (closed[i] || g[i] === Infinity) continue;
      const f = g[i] + dist(nodes[i], goal);
      if (f < best) { best = f; cur = i; }
    }
    if (cur === -1) return [];
    if (cur === 1) break;
    closed[cur] = true;
    for (let j = 0; j < n; j++) {
      if (closed[j] || j === cur) continue;
      const cand = g[cur] + dist(nodes[cur], nodes[j]);
      if (cand < g[j] && segmentClear(nodes[cur], nodes[j], walk)) { g[j] = cand; prev[j] = cur; }
    }
  }
  const path: Pt[] = [];
  for (let i = 1; i !== 0; i = prev[i]) path.unshift(nodes[i]);
  return path;
}

export function scaleAt(y: number, s: SceneScale): number {
  const span = s.yNear - s.yFar;
  const t = span === 0 ? 1 : Math.max(0, Math.min(1, (y - s.yFar) / span));
  return s.sFar + t * (s.sNear - s.sFar);
}
