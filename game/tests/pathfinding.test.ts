import { describe, test, expect } from 'vitest';
import { pointInPolygon, isWalkable } from '../src/engine/geometry';
import { findPath, scaleAt } from '../src/engine/pathfinding';
import type { Pt, WalkArea } from '../src/engine/types';

const L: Pt[] = [[0, 0], [200, 0], [200, 100], [100, 100], [100, 200], [0, 200]];
const walkL: WalkArea = { polygon: L, holes: [] };
const holed: WalkArea = {
  polygon: [[0, 0], [300, 0], [300, 300], [0, 300]],
  holes: [[[100, 100], [200, 100], [200, 200], [100, 200]]],
};
const near = (a: Pt, b: Pt, eps = 1) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= eps;
const length = (from: Pt, path: Pt[]) => {
  let d = 0, p = from;
  for (const q of path) { d += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
  return d;
};

describe('geometry', () => {
  test('pointInPolygon', () => {
    expect(pointInPolygon([50, 50], L)).toBe(true);
    expect(pointInPolygon([150, 150], L)).toBe(false);
  });
  test('isWalkable excludes holes', () => {
    expect(isWalkable([50, 50], holed)).toBe(true);
    expect(isWalkable([150, 150], holed)).toBe(false);
  });
});

describe('findPath', () => {
  test('straight line when visible', () => {
    expect(findPath([10, 10], [190, 50], walkL)).toEqual([[190, 50]]);
  });
  test('goes around the L corner', () => {
    const p = findPath([190, 50], [50, 190], walkL);
    expect(p).toHaveLength(2);
    expect(near(p[0], [100, 100])).toBe(true);
    expect(p[1]).toEqual([50, 190]);
  });
  test('goes around a hole', () => {
    const from: Pt = [50, 150];
    const p = findPath(from, [250, 150], holed);
    expect(length(from, p)).toBeGreaterThan(200);
    let prev = from;
    for (const q of p) {
      const mid: Pt = [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2];
      expect(pointInPolygon(mid, holed.holes[0])).toBe(false);
      prev = q;
    }
    expect(p[p.length - 1]).toEqual([250, 150]);
  });
  test('target outside the area is clamped to a walkable point', () => {
    const p = findPath([10, 10], [500, 50], walkL);
    const end = p[p.length - 1];
    expect(isWalkable(end, walkL)).toBe(true);
    expect(end[0]).toBeLessThanOrEqual(200);
  });
  test('target inside a hole is clamped to a walkable point', () => {
    const p = findPath([50, 50], [150, 140], holed);
    expect(isWalkable(p[p.length - 1], holed)).toBe(true);
  });
});

describe('scaleAt', () => {
  const s = { yFar: 100, sFar: 0.5, yNear: 300, sNear: 1 };
  test('interpolates and clamps', () => {
    expect(scaleAt(100, s)).toBe(0.5);
    expect(scaleAt(200, s)).toBe(0.75);
    expect(scaleAt(400, s)).toBe(1);
    expect(scaleAt(0, s)).toBe(0.5);
  });
});
