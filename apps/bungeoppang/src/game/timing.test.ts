import { describe, expect, it } from 'vitest';
import { bakeGauge, BURNT_AT_MS, judge, PERFECT_FROM_MS, PERFECT_TO_MS } from './bake.ts';
import { bakingHint } from './labels.ts';
import { buy, fitSlots, newGame, perfectBonusMs, UPGRADES } from './state.ts';
import { load, save } from './save.ts';

const S = 1000;

describe('quicker baking', () => {
  it('is perfect between 6 and 12 seconds and burnt from 18', () => {
    expect([PERFECT_FROM_MS, PERFECT_TO_MS, BURNT_AT_MS]).toEqual([6 * S, 12 * S, 18 * S]);
    expect(judge(5 * S)).toBe('raw');
    expect(judge(9 * S)).toBe('perfect');
    expect(judge(13 * S)).toBe('overdone');
    expect(judge(18 * S)).toBe('burnt');
  });

  it('a good mold adds two seconds of perfect per level', () => {
    const g = buy({ ...newGame(), money: 100_000 }, 'goodMold');
    expect(perfectBonusMs(g)).toBe(2 * S);
    expect(UPGRADES.goodMold.description).toContain('2초');
  });

  it('hints follow the same bands', () => {
    expect(bakingHint(5 * S)).toBe('아직 하얘요');
    expect(bakingHint(7 * S)).toContain('딱 좋아요');
    expect(bakingHint(13 * S, 2 * S)).toContain('딱 좋아요');
    expect(bakingHint(15 * S)).toContain('탔을지도');
    expect(bakingHint(19 * S)).toContain('탄 냄새');
  });
});

describe('bakeGauge (the baking timer)', () => {
  it('shows elapsed seconds, where the needle is, and the perfect window', () => {
    const g = bakeGauge(9 * S);
    expect(g.seconds).toBe(9);
    expect(g.doneness).toBe('perfect');
    expect(g.at).toBeCloseTo(9 / 18);
    expect(g.perfectFrom).toBeCloseTo(6 / 18);
    expect(g.perfectTo).toBeCloseTo(12 / 18);
  });

  it('widens the window with the mold bonus and stops the needle at the end', () => {
    const g = bakeGauge(40 * S, 2 * S);
    expect(g.at).toBe(1);
    expect(g.doneness).toBe('burnt');
    expect(g.perfectTo).toBeCloseTo(14 / 20);
  });

  it('treats broken times as zero', () => {
    expect(bakeGauge(Number.NaN).at).toBe(0);
    expect(bakeGauge(-5).seconds).toBe(0);
  });
});

describe('a bigger mold', () => {
  it('starts with four cavities and grows to six and eight', () => {
    let g = { ...newGame(), money: 100_000 };
    expect(g.mold.slots).toHaveLength(4);
    g = buy(g, 'slots');
    expect(g.mold.slots).toHaveLength(6);
    g = buy(g, 'slots');
    expect(g.mold.slots).toHaveLength(8);
    expect(UPGRADES.slots.description.replace(/\u00a0/g, ' ')).toContain('4 → 6 → 8');
  });

  it('grows an older, smaller mold to its level when loading', () => {
    const old = {
      ...newGame(),
      mold: {
        slots: [
          { stage: 'batter' as const },
          { stage: 'empty' as const },
          { stage: 'empty' as const },
        ],
        closedAt: null,
        fresh: [],
      },
    };
    const g = load(save(old));
    expect(g.mold.slots).toHaveLength(4);
    expect(g.mold.slots[0]?.stage).toBe('batter');
    expect(fitSlots(g)).toBe(g);
  });
});
