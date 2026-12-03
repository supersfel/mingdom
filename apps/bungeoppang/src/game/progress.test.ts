import { describe, expect, it } from 'vitest';
import { POUR_FULL_MS } from './pour.ts';
import { load, save } from './save.ts';
import {
  addFilling,
  closeLid,
  dailyGoal,
  GOAL_REP,
  newGame,
  openLid,
  pourInto,
  repRank,
  rollDay,
  serve,
  STREAK_BONUS,
} from './state.ts';
import type { Bread, GameState, Order } from './types.ts';

/** Fills cavity i just right with red bean. */
const ready = (g: GameState, i: number) =>
  pourInto(addFilling(pourInto(g, i, POUR_FULL_MS), i, 'redBean'), i, POUR_FULL_MS);
const PERFECT_AFTER = 8_000;
const RAW_AFTER = 1_000;
const bake = (g: GameState, after: number, slots = [0, 1]) => {
  const filled = slots.reduce(ready, { ...g, mold: { ...g.mold, fresh: [] } });
  return openLid(closeLid(filled, 0), after);
};

describe('streak of perfect bakes', () => {
  it('counts bakes where every bread came out just right, and pays a growing bonus', () => {
    const one = bake(newGame(), PERFECT_AFTER);
    expect(one.stats.streak).toBe(1);
    expect(one.lastBake?.bonus ?? 0).toBe(0);
    const two = bake(one, PERFECT_AFTER);
    expect(two.stats.streak).toBe(2);
    expect(two.lastBake?.bonus).toBe(STREAK_BONUS);
    const three = bake(two, PERFECT_AFTER);
    expect(three.lastBake?.bonus).toBe(2 * STREAK_BONUS);
    // The bonus is paid on the spot.
    const spent = 2 * (100 + 100);
    expect(three.money).toBe(two.money - spent + 2 * STREAK_BONUS);
  });

  it('the bonus stops growing at four times', () => {
    let g = newGame();
    g = { ...g, money: 100_000 };
    for (let i = 0; i < 8; i++) g = bake(g, PERFECT_AFTER);
    expect(g.stats.streak).toBe(8);
    expect(g.lastBake?.bonus).toBe(4 * STREAK_BONUS);
  });

  it('one bread off and the streak starts again', () => {
    const two = bake(bake(newGame(), PERFECT_AFTER), PERFECT_AFTER);
    expect(bake(two, RAW_AFTER).stats.streak).toBe(0);
  });
});

const order = (count: number): Order => ({
  id: 77,
  filling: 'redBean',
  count,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 0,
});
const breads = (n: number, doneness: Bread['doneness'] = 'perfect'): Bread[] =>
  Array.from({ length: n }, (_, i) => ({ id: 500 + i, filling: 'redBean', doneness }));
const sell = (g: GameState, n: number, doneness: Bread['doneness'] = 'perfect') =>
  serve(
    { ...g, tray: breads(n, doneness), customers: [order(n)] },
    77,
    breads(n).map((b) => b.id),
  );

describe("today's goal", () => {
  it('starts at 2,000원, then aims near the best day', () => {
    expect(dailyGoal(0)).toBe(2_000);
    expect(dailyGoal(1_200)).toBe(2_000);
    expect(dailyGoal(10_000)).toBe(9_000);
    const g = { ...newGame(), stats: { ...newGame().stats, bestDay: 10_000, day: '2026-12-02' } };
    expect(rollDay(g, '2026-12-03').stats).toMatchObject({ goal: 9_000, goalHit: false });
  });

  it('reaching it once raises the reputation', () => {
    const g = { ...newGame(), stats: { ...newGame().stats, goal: 1_000 } };
    const hit = sell(g, 2);
    expect(hit.stats.goalHit).toBe(true);
    const rep = hit.stats.reputation;
    expect(rep).toBeGreaterThanOrEqual(GOAL_REP);
    const again = sell(hit, 2);
    expect(again.stats.reputation - rep).toBeLessThan(GOAL_REP);
  });
});

describe('reputation', () => {
  it('grows a little with every just-right bread sold, not with the others', () => {
    expect(sell(newGame(), 2).stats.reputation).toBe(2);
    expect(sell(newGame(), 2, 'raw').stats.reputation).toBe(0);
  });

  it('has a name for every level', () => {
    expect(repRank(0)).toBe('새로 연 가게');
    expect(repRank(25)).toBe('동네 단골집');
    expect(repRank(55)).toBe('소문난 가게');
    expect(repRank(90)).toBe('줄 서는 맛집');
  });
});

describe('saves', () => {
  it('keep the streak and goal; old saves get sensible values', () => {
    const g = {
      ...newGame(),
      stats: { ...newGame().stats, streak: 3, goal: 4_500, goalHit: true },
    };
    expect(load(save(g)).stats).toMatchObject({ streak: 3, goal: 4_500, goalHit: true });
    const old = JSON.parse(save(newGame()));
    delete old.stats.streak;
    delete old.stats.goal;
    delete old.stats.goalHit;
    old.stats.bestDay = 6_000;
    expect(load(JSON.stringify(old)).stats).toMatchObject({
      streak: 0,
      goal: 5_500,
      goalHit: false,
    });
    old.stats.streak = -4;
    old.stats.goal = 'big';
    expect(load(JSON.stringify(old)).stats).toMatchObject({ streak: 0, goal: 5_500 });
  });
});
