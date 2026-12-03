import { describe, expect, it } from 'vitest';
import { payFor, SAUCE_STEP } from './economy.ts';
import { buy, newGame, UPGRADES } from './state.ts';
import { load, save } from './save.ts';
import type { Bread, Order } from './types.ts';

const order: Order = { id: 1, filling: 'redBean', count: 2, arrivedAt: 0, patienceMs: 1, face: 0 };
const breads: Bread[] = [
  { id: 1, filling: 'redBean', doneness: 'perfect' },
  { id: 2, filling: 'redBean', doneness: 'perfect' },
];

describe('secret sauce (비법 소스)', () => {
  it('raises what the same breads sell for, a step at a time', () => {
    const base = payFor(order, breads).pay;
    expect(payFor(order, breads, 0).pay).toBe(base);
    expect(payFor(order, breads, 1).pay).toBe(Math.round((base * (1 + SAUCE_STEP)) / 10) * 10);
    expect(payFor(order, breads, 5).pay).toBeGreaterThan(payFor(order, breads, 4).pay);
  });

  it('has five levels; each costs more than the last, but never double', () => {
    const u = UPGRADES.recipe;
    expect(u.maxLevel).toBe(5);
    for (let l = 1; l < 5; l++) {
      expect(u.cost(l)).toBeGreaterThan(u.cost(l - 1));
      expect(u.cost(l)).toBeLessThan(u.cost(l - 1) * 1.6);
    }
    expect(u.cost(4)).toBeLessThanOrEqual(25_000);
  });

  it('can be bought, and an old save without it still loads', () => {
    const g = buy({ ...newGame(), money: 10_000 }, 'recipe');
    expect(g.levels.recipe).toBe(1);
    const old = JSON.parse(save(newGame()));
    delete old.levels.recipe;
    expect(load(JSON.stringify(old)).levels.recipe).toBe(0);
  });
});
