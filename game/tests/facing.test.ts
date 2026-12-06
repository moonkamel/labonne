import { test, expect } from 'vitest';
import { facingFor } from '../src/engine/facing';

test('mostly horizontal movement shows the profile, flipped to the left', () => {
  expect(facingFor(10, 2)).toEqual({ view: 'side', flip: false });
  expect(facingFor(-10, -3)).toEqual({ view: 'side', flip: true });
});

test('mostly vertical movement shows the back going up and the front going down', () => {
  expect(facingFor(1, -10)).toEqual({ view: 'back', flip: false });
  expect(facingFor(-1, 10)).toEqual({ view: 'front', flip: false });
});

test('no movement faces the camera', () => {
  expect(facingFor(0, 0)).toEqual({ view: 'front', flip: false });
});

import { walkFrame } from '../src/engine/facing';

test('walk frame advances with the distance walked, one cycle per stride', () => {
  // stride = 0.75 × 100 px = 75 px for 8 frames → a new frame every 9.375 px
  expect(walkFrame(0, 100, 8, 0.75)).toBe(0);
  expect(walkFrame(9, 100, 8, 0.75)).toBe(0);
  expect(walkFrame(10, 100, 8, 0.75)).toBe(1);
  expect(walkFrame(74, 100, 8, 0.75)).toBe(7);
  expect(walkFrame(75, 100, 8, 0.75)).toBe(0);
});

test('walk frame: a taller drawing takes longer strides', () => {
  expect(walkFrame(20, 200, 8, 0.75)).toBe(1);
});
