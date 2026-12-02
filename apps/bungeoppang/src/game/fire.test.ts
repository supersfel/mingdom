import { describe, expect, it } from 'vitest';
import { bakeGauge, judge } from './bake.ts';
import { bakingHint } from './labels.ts';
import {
  bakeUnitMs,
  buy,
  closeLid,
  newGame,
  openLid,
  pour,
  top,
  addFilling,
  UPGRADES,
} from './state.ts';

const S = 1000;
const withFire = (level: number) => ({
  ...newGame(),
  levels: { ...newGame().levels, fire: level },
});
const bakeFor = (level: number, ms: number) => {
  const g = top(addFilling(pour(withFire(level), 0), 0, 'redBean'), 0);
  return openLid(closeLid(g, 0), ms).tray[0]?.doneness;
};

describe('strong fire (센 불)', () => {
  it('cuts the time to a perfect bread from 6 to 4 to 2 seconds', () => {
    expect([0, 1, 2].map((l) => bakeUnitMs(withFire(l)))).toEqual([6 * S, 4 * S, 2 * S]);
    expect(bakeFor(0, 3 * S)).toBe('raw');
    expect(bakeFor(1, 4 * S)).toBe('perfect');
    expect(bakeFor(2, 2 * S)).toBe('perfect');
  });

  it('also narrows the perfect window, so it is quicker but harder', () => {
    // Bands scale with the fire: perfect from 1x to 2x, burnt from 3x.
    expect(judge(4 * S, 0, 2 * S)).toBe('overdone');
    expect(judge(6 * S, 0, 2 * S)).toBe('burnt');
    expect(judge(10 * S, 0, 4 * S)).toBe('overdone');
    expect(judge(12 * S, 0, 4 * S)).toBe('burnt');
  });

  it('keeps the timer and hints in step with the fire', () => {
    const g = bakeGauge(2 * S, 0, 2 * S);
    expect(g.doneness).toBe('perfect');
    expect(g.perfectFrom).toBeCloseTo(1 / 3);
    expect(g.perfectTo).toBeCloseTo(2 / 3);
    expect(bakingHint(2 * S, 0, 2 * S)).toBe('노릇노릇! 지금 열면 딱 좋아요');
  });

  it('is sold in two levels', () => {
    expect(UPGRADES.fire.maxLevel).toBe(2);
    let g = buy({ ...newGame(), money: 100_000 }, 'fire');
    g = buy(g, 'fire');
    expect(g.levels.fire).toBe(2);
    expect(buy(g, 'fire')).toBe(g);
  });
});
