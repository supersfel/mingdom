import { describe, expect, it } from 'vitest';
import { holesError, holesOf } from './holes.ts';

describe('the holes of a coal briquette seen from above (#1093)', () => {
  it('has one spot per hole, ring by ring from the middle', () => {
    const holes = holesOf([1, 7, 14]);
    expect(holes).toHaveLength(22);
    expect(holes[0]).toEqual({ x: 0, y: 0, ring: 0 });
    expect(holes.filter((h) => h.ring === 2)).toHaveLength(14);
  });
  it('keeps every hole inside the rim and off its neighbours', () => {
    for (const rings of [
      [1, 8],
      [1, 6, 12],
      [1, 7, 14],
      [1, 8, 16],
    ]) {
      const holes = holesOf(rings);
      for (const [i, a] of holes.entries()) {
        expect(Math.hypot(a.x, a.y)).toBeLessThan(0.9);
        for (const b of holes.slice(i + 1))
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.2);
      }
    }
  });
  it('takes one to three pieces, each with a name and rings that can be drawn', () => {
    const ok = { rings: [1, 7, 14], label: '중부' };
    expect(holesError({ items: [ok] })).toBeNull();
    expect(holesError({ items: [ok, { rings: [1, 8, 16], label: '남부' }] })).toBeNull();
    for (const items of [
      [],
      [ok, ok, ok, ok],
      [{ ...ok, label: '' }],
      [{ ...ok, rings: [] }],
      [{ ...ok, rings: [2, 7] }],
      [{ ...ok, rings: [1, 40] }],
      undefined,
    ])
      expect(holesError({ items })).toContain('holes');
  });
});
