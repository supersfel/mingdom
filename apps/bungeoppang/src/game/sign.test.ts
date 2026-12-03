import { describe, expect, it } from 'vitest';
import { buy, customerEveryMs, newGame, UPGRADES } from './state.ts';
import type { GameState } from './types.ts';

const withSign = (level: number, reputation = 0): GameState => {
  const g = newGame();
  return {
    ...g,
    levels: { ...g.levels, sign: level },
    stats: { ...g.stats, reputation },
  };
};

describe('the sign', () => {
  it('can be upgraded six times now', () => {
    expect(UPGRADES.sign.maxLevel).toBe(6);
    let g: GameState = { ...newGame(), money: 1_000_000 };
    for (let i = 0; i < 8; i++) g = buy(g, 'sign');
    expect(g.levels.sign).toBe(6);
  });

  it('brings customers sooner at every level, never absurdly fast', () => {
    const gaps = [0, 1, 2, 3, 4, 5, 6].map((l) => customerEveryMs(withSign(l)));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1] ?? 0);
    expect(gaps[3]).toBe(6_000);
    expect(customerEveryMs(withSign(6, 100))).toBeGreaterThanOrEqual(2_500);
  });

  it('costs more for the later levels', () => {
    const costs = [0, 1, 2, 3, 4, 5].map((l) => UPGRADES.sign.cost(l));
    for (let i = 1; i < costs.length; i++) expect(costs[i]).toBeGreaterThan(costs[i - 1] ?? 0);
    expect(costs.slice(0, 3)).toEqual([2_500, 5_000, 7_500]);
  });
});
