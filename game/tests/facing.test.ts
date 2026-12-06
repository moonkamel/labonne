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
