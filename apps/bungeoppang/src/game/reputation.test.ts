import { describe, expect, it } from 'vitest';
import { BATTER_COST, DEBT_LIMIT, SPILL_COST, priceOf } from './economy.ts';
import { POUR_FULL_MS, SPILL_FROM, slotLevel } from './pour.ts';
import { load, save } from './save.ts';
import {
  addFilling,
  closeLid,
  customerEveryMs,
  dropImpatient,
  newGame,
  openLid,
  patienceBonus,
  pourInto,
  serve,
  REP_PER_EDGE,
  REP_PER_MISS,
  REP_PER_PERFECT,
} from './state.ts';
import type { Bread, GameState, Order } from './types.ts';

const ms = (level: number) => Math.round(level * POUR_FULL_MS);
const order = (count = 1): Order => ({
  id: 99,
  filling: 'redBean',
  count,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 0,
});
const edgeBread = (id: number): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  wings: true,
});

describe('spilling costs a little more batter', () => {
  it('pays extra once, the moment the batter runs over the edge', () => {
    const just = pourInto(newGame(), 0, ms(1));
    const spilled = pourInto(newGame(), 0, ms(1.4));
    expect(just.money - spilled.money).toBe(SPILL_COST);
    // Pouring more into an already spilled cavity costs nothing more.
    expect(pourInto(spilled, 0, ms(0.1)).money).toBe(spilled.money);
  });

  it('without money for the extra batter, it stops at the brim', () => {
    const g = { ...newGame(), money: -DEBT_LIMIT + BATTER_COST };
    const poured = pourInto(g, 0, ms(1.5));
    expect(poured.money).toBe(-DEBT_LIMIT);
    expect(slotLevel(poured.mold.slots[0])).toBeLessThanOrEqual(SPILL_FROM);
  });
});

describe('reputation', () => {
  it('a crispy-edged bread sells at the normal price but the shop gets known for it', () => {
    expect(priceOf(edgeBread(1))).toBe(priceOf({ ...edgeBread(1), wings: false }));
    const g: GameState = { ...newGame(), tray: [edgeBread(1)], customers: [order()] };
    const sold = serve(g, 99, [1]);
    // +1 more because it is also just right.
    expect(sold.stats.reputation).toBe(REP_PER_EDGE + REP_PER_PERFECT);
  });

  it('drops a little when a customer gives up waiting, never below zero', () => {
    const g: GameState = {
      ...newGame(),
      customers: [order()],
      stats: { ...newGame().stats, reputation: 1 },
    };
    expect(dropImpatient(g, 120_000).stats.reputation).toBe(Math.max(0, 1 - REP_PER_MISS));
  });

  it('a well-known shop gets customers more often, who wait longer', () => {
    const plain = newGame();
    const famous = { ...plain, stats: { ...plain.stats, reputation: 100 } };
    expect(customerEveryMs(famous)).toBeLessThan(customerEveryMs(plain));
    expect(patienceBonus(famous)).toBeGreaterThan(patienceBonus(plain));
  });

  it('survives a reload, and an old save starts at zero', () => {
    const g = { ...newGame(), stats: { ...newGame().stats, reputation: 12 } };
    expect(load(save(g)).stats.reputation).toBe(12);
    const old = JSON.parse(save(newGame()));
    delete old.stats.reputation;
    expect(load(JSON.stringify(old)).stats.reputation).toBe(0);
    old.stats.reputation = 'lots';
    expect(load(JSON.stringify(old)).stats.reputation).toBe(0);
  });

  it('a spilled cavity bakes into an edged bread', () => {
    const g = pourInto(addFilling(pourInto(newGame(), 0, ms(1.4)), 0, 'redBean'), 0, ms(1));
    const baked = openLid(closeLid(g, 0), 9_000);
    expect(baked.tray.at(-1)?.wings).toBe(true);
  });
});
