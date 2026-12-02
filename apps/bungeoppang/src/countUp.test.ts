import { describe, expect, it } from 'vitest';
import { tween } from './useCountUp.ts';

describe('tween', () => {
  it('starts at from and ends at to', () => {
    expect(tween(0, 700, 0)).toBe(0);
    expect(tween(0, 700, 1)).toBe(700);
  });
  it('eases out and stays a whole number', () => {
    const mid = tween(0, 700, 0.5);
    expect(Number.isInteger(mid)).toBe(true);
    expect(mid).toBeGreaterThan(350);
    expect(mid).toBeLessThan(700);
  });
  it('clamps progress outside 0..1', () => {
    expect(tween(100, 200, 2)).toBe(200);
    expect(tween(100, 200, -1)).toBe(100);
  });
});
