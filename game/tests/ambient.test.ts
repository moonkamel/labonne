import { describe, test, expect } from 'vitest';
import { flicker, pulse } from '../src/engine/ambient';
import { validateContent } from '../src/engine/validate';
import { content } from '../src/content';

describe('ambient', () => {
  test('flicker stays between 1 - amount and 1', () => {
    for (let t = 0; t < 20000; t += 37) {
      const v = flicker(t, 3, 0.4);
      expect(v).toBeGreaterThanOrEqual(0.6 - 1e-9);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  test('flicker with amount 0 is steady', () => {
    expect(flicker(1234, 1, 0)).toBe(1);
  });

  test('flicker differs between seeds (lamps do not blink in sync)', () => {
    const a = [0, 500, 1000, 1500].map((t) => flicker(t, 1, 0.5));
    const b = [0, 500, 1000, 1500].map((t) => flicker(t, 2, 0.5));
    expect(a).not.toEqual(b);
  });

  test('pulse is on for the first part of each period', () => {
    expect(pulse(0, 1000, 0.2)).toBe(true);
    expect(pulse(150, 1000, 0.2)).toBe(true);
    expect(pulse(500, 1000, 0.2)).toBe(false);
    expect(pulse(1100, 1000, 0.2)).toBe(true);
  });

  test('validation detects a rain area with fewer than 3 points', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.ambient = [{ type: 'rain', polygon: [[0, 0], [1, 1]] }];
    expect(validateContent(broken).join()).toContain('ambiance');
  });

  test('validation detects a bad colour', () => {
    const broken = structuredClone(content);
    broken.scenes.cantina.ambient = [{ type: 'glow', x: 1, y: 1, r: 5, color: 'orange' }];
    expect(validateContent(broken).join()).toContain('couleur');
  });
});

describe('props', () => {
  test('validation accepts a numeric condition on a declared flag', () => {
    const c = structuredClone(content);
    c.scenes.cantina.props = [{ image: 'images/cantina.jpg', x: 0, y: 0, w: 10, h: 10, if: ['intro_vue==0'] }];
    expect(validateContent(c)).toEqual([]);
  });

  test('validation detects an undeclared flag in a prop condition', () => {
    const c = structuredClone(content);
    c.scenes.cantina.props = [{ image: 'images/cantina.jpg', x: 0, y: 0, w: 10, h: 10, if: ['bague9==1'] }];
    expect(validateContent(c).join()).toContain('bague9');
  });

  test('validation detects a prop without size', () => {
    const c = structuredClone(content);
    c.scenes.cantina.props = [{ image: 'images/cantina.jpg', x: 0, y: 0, w: 0, h: 10 }];
    expect(validateContent(c).join()).toContain('image posée');
  });
});
