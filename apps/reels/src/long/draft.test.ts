import { describe, expect, it } from 'vitest';
import { channelsOf, draftError, PIECE, sparksOf } from './draft.ts';

describe('air rising through a coal briquette, cut in half (#1093)', () => {
  it('has no way up without holes', () => {
    expect(channelsOf({ holes: 0, label: '없음' })).toEqual([]);
    expect(sparksOf({ holes: 0, label: '없음' }, 1)).toEqual([]);
  });
  it('spreads the channels evenly inside the piece', () => {
    const xs = channelsOf({ holes: 5, label: '있음' }).map((c) => c.x);
    expect(xs).toHaveLength(5);
    expect(xs[2]).toBeCloseTo(PIECE.width / 2);
    expect(Math.min(...xs)).toBeGreaterThan(0);
    expect(Math.max(...xs)).toBeLessThan(PIECE.width);
  });
  it('lines the two pieces up when stacked, or shifts the upper one by half a gap', () => {
    const level = (stack: 'match' | 'off', piece: number) =>
      channelsOf({ holes: 5, label: 'x', stack })
        .filter((c) => c.piece === piece)
        .map((c) => c.x);
    expect(level('match', 1)).toEqual(level('match', 0));
    for (const x of level('off', 1))
      for (const y of level('off', 0)) expect(Math.abs(x - y)).toBeGreaterThan(10);
  });
  it('carries the sparks to the top only when the holes meet', () => {
    const top = (stack: 'match' | 'off') =>
      Math.max(
        ...Array.from({ length: 60 }, (_, i) =>
          sparksOf({ holes: 5, label: 'x', stack }, i / 10).map((s) => s.up),
        ).flat(),
      );
    expect(top('match')).toBeGreaterThan(PIECE.height * 1.9);
    expect(top('off')).toBeLessThanOrEqual(PIECE.height);
  });
  it('keeps still pictures and renders the same: the time alone decides', () => {
    const d = { holes: 3, label: 'x' };
    expect(sparksOf(d, 1.25)).toEqual(sparksOf(d, 1.25));
  });
  it('takes one or two pieces, each with a name', () => {
    const ok = { holes: 5, label: '있음' };
    expect(draftError({ items: [ok] })).toBeNull();
    expect(draftError({ items: [{ ...ok, stack: 'off' }, ok] })).toBeNull();
    for (const items of [
      [],
      [ok, ok, ok],
      [{ ...ok, label: ' ' }],
      [{ ...ok, holes: 9 }],
      [{ ...ok, holes: 1.5 }],
      [{ ...ok, stack: 'side' }],
      [{ holes: 0, label: 'x', stack: 'off' }],
      undefined,
    ])
      expect(draftError({ items })).toContain('draft');
  });
});
