import { describe, expect, it } from 'vitest';
import { judge, PERFECT_FROM_MS, PERFECT_TO_MS, BURNT_AT_MS } from './bake.ts';
import { BATTER_COST, FILLING_COST, isFlawed, priceOf, payFor, START_MONEY } from './economy.ts';
import {
  addFilling,
  buy,
  closeLid,
  dropImpatient,
  newGame,
  openLid,
  pour,
  serve,
  spawnCustomer,
  top,
  TRAY_MAX,
  UPGRADES,
} from './state.ts';
import { load, save } from './save.ts';
import type { GameState } from './types.ts';

const S = 1000;

/** Fill slot i with red bean all the way to "topped". */
function prepare(state: GameState, i: number, filling: 'redBean' | 'custard' = 'redBean') {
  return top(addFilling(pour(state, i), i, filling), i);
}

describe('judge (how well a bread is baked)', () => {
  it('follows the time bands', () => {
    expect(judge(5 * S)).toBe('raw');
    expect(judge(PERFECT_FROM_MS)).toBe('perfect');
    expect(judge(PERFECT_TO_MS - 1)).toBe('perfect');
    expect(judge(PERFECT_TO_MS)).toBe('overdone');
    expect(judge(BURNT_AT_MS)).toBe('burnt');
  });

  it('widens the perfect band with a better mold', () => {
    expect(judge(PERFECT_TO_MS + 3 * S)).toBe('overdone');
    expect(judge(PERFECT_TO_MS + 3 * S, 5 * S)).toBe('perfect');
  });

  it('treats negative or broken times as raw', () => {
    expect(judge(-10)).toBe('raw');
    expect(judge(Number.NaN)).toBe('raw');
  });
});

describe('prices', () => {
  it('pays more for perfect and nothing for burnt', () => {
    expect(priceOf({ id: 1, filling: 'redBean', doneness: 'perfect' })).toBe(600);
    expect(priceOf({ id: 1, filling: 'redBean', doneness: 'raw' })).toBe(250);
    expect(priceOf({ id: 1, filling: 'redBean', doneness: 'overdone' })).toBe(250);
    expect(priceOf({ id: 1, filling: 'redBean', doneness: 'burnt' })).toBe(0);
    expect(priceOf({ id: 1, filling: 'custard', doneness: 'perfect' })).toBe(840);
  });

  it('adds a tip when every bread in the order is perfect', () => {
    const order = {
      id: 1,
      filling: 'redBean' as const,
      count: 2,
      arrivedAt: 0,
      patienceMs: 60 * S,
      face: 0,
    };
    const perfect = [1, 2].map((id) => ({
      id,
      filling: 'redBean' as const,
      doneness: 'perfect' as const,
    }));
    expect(payFor(order, perfect)).toEqual({ ok: true, pay: 1200, tip: 200 });
  });

  it('refuses the wrong filling, the wrong count, or burnt bread', () => {
    const order = {
      id: 1,
      filling: 'redBean' as const,
      count: 1,
      arrivedAt: 0,
      patienceMs: 60 * S,
      face: 0,
    };
    expect(payFor(order, [{ id: 1, filling: 'custard', doneness: 'perfect' }]).ok).toBe(false);
    expect(payFor(order, []).ok).toBe(false);
    expect(payFor(order, [{ id: 1, filling: 'redBean', doneness: 'burnt' }]).ok).toBe(false);
  });
});

describe('the mold', () => {
  it('starts with four empty slots, an open lid and money for ingredients', () => {
    const g = newGame();
    expect(g.mold.slots).toHaveLength(4);
    expect(g.mold.slots.every((s) => s.stage === 'empty')).toBe(true);
    expect(g.mold.closedAt).toBeNull();
    expect(g.money).toBe(START_MONEY);
    expect(g.unlocked).toEqual(['redBean', 'custard']);
  });

  it('goes batter → filling → topped, in order only', () => {
    let g = newGame();
    expect(addFilling(g, 0, 'redBean')).toBe(g); // no batter yet: ignored
    g = pour(g, 0);
    expect(g.mold.slots[0]).toMatchObject({ stage: 'batter' });
    expect(addFilling(g, 0, 'pizza')).toBe(g); // pizza is locked
    g = addFilling(g, 0, 'redBean');
    expect(g.mold.slots[0]).toMatchObject({ stage: 'filled', filling: 'redBean' });
    g = top(g, 0);
    expect(g.mold.slots[0]).toMatchObject({ stage: 'topped', filling: 'redBean' });
  });

  it('bakes topped slots by how long the lid stayed closed', () => {
    let g = prepare(prepare(newGame(), 0), 1);
    g = closeLid(g, 1000);
    expect(g.mold.closedAt).toBe(1000);
    expect(pour(g, 2)).toBe(g); // cannot pour while closed

    g = openLid(g, 1000 + 9 * S);
    expect(g.mold.closedAt).toBeNull();
    expect(g.mold.slots.every((s) => s.stage === 'empty')).toBe(true);
    expect(g.tray.map((b) => b.doneness)).toEqual(['perfect', 'perfect']);
    expect(g.lastBake).toEqual({ perfect: 2, raw: 0, overdone: 0, burnt: 0, wasted: 0 });
    expect(g.stats.baked).toBe(2);
    expect(g.stats.perfect).toBe(2);
  });

  it('puts batter baked without filling on the rack as a mistake, never throws it away', () => {
    let g = pour(prepare(newGame(), 0), 1);
    g = openLid(closeLid(g, 0), 8 * S);
    expect(g.tray).toHaveLength(2);
    expect(g.tray[1]).toMatchObject({ hollow: true, doneness: 'perfect' });
    expect(isFlawed(g.tray[1]!)).toBe(true);
    expect(g.lastBake?.wasted).toBe(1);
    // It looks like any bread from outside: whoever gets it bites into nothing and gets angry.
    const order = {
      id: 1,
      filling: 'custard' as const,
      count: 1,
      arrivedAt: 0,
      patienceMs: 1,
      face: 0,
    };
    expect(payFor(order, [g.tray[1]!]).angry).toBe(true);
  });

  it('keeps at most TRAY_MAX breads, dropping the oldest', () => {
    let g: GameState = {
      ...newGame(),
      tray: Array.from({ length: TRAY_MAX }, (_, id) => ({
        id,
        filling: 'redBean' as const,
        doneness: 'raw' as const,
      })),
      nextId: TRAY_MAX,
    };
    g = openLid(closeLid(prepare(g, 0), 0), 8 * S);
    expect(g.tray).toHaveLength(TRAY_MAX);
    expect(g.tray[0]?.id).toBe(1);
    expect(g.tray.at(-1)?.doneness).toBe('perfect');
  });

  it('ignores closing an empty mold and opening an open one', () => {
    const g = newGame();
    expect(closeLid(g, 0)).toBe(g);
    expect(openLid(g, 0)).toBe(g);
  });
});

describe('customers', () => {
  const rng = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length] ?? 0;
  };

  it('arrive wanting an unlocked filling, one to three breads', () => {
    const g = spawnCustomer(newGame(), 5000, rng([0.99, 0.99, 0.5, 0.1, 0.1, 0.1]));
    expect(g.customers).toHaveLength(1);
    expect(g.customers[0]).toMatchObject({ filling: 'custard', count: 3, arrivedAt: 5000 });
  });

  it('queue up to four at a time to start', () => {
    let g = newGame();
    for (let i = 0; i < 6; i++) g = spawnCustomer(g, i, rng([0.1]));
    expect(g.customers).toHaveLength(4);
  });

  it('leave when they run out of patience', () => {
    let g = spawnCustomer(newGame(), 0, rng([0.1]));
    const patience = g.customers[0]?.patienceMs ?? 0;
    expect(dropImpatient(g, patience - 1).customers).toHaveLength(1);
    g = dropImpatient(g, patience + 1);
    expect(g.customers).toHaveLength(0);
    expect(g.stats.missed).toBe(1);
  });

  it('pay when served correctly, and the breads leave the tray', () => {
    let g = prepare(newGame(), 0);
    g = openLid(closeLid(g, 0), 9 * S);
    g = spawnCustomer(g, 0, rng([0.1, 0.1]));
    const order = g.customers[0];
    const bread = g.tray[0];
    if (!order || !bread) throw new Error('setup');

    g = serve(g, order.id, [bread.id]);
    expect(g.money).toBe(START_MONEY - BATTER_COST - FILLING_COST.redBean + 600 + 100);
    expect(g.tray).toHaveLength(0);
    expect(g.customers).toHaveLength(0);
    expect(g.stats).toMatchObject({ sold: 1, earnedToday: 700, bestDay: 700 });
  });

  it('do not pay for a wrong order and keep waiting', () => {
    let g = prepare(newGame(), 0);
    g = openLid(closeLid(g, 0), 1 * S); // raw is fine, but count is wrong below
    g = spawnCustomer(g, 0, rng([0.1, 0.9]));
    const order = g.customers[0];
    if (!order) throw new Error('setup');
    expect(order.count).toBeGreaterThan(1);
    expect(
      serve(
        g,
        order.id,
        g.tray.map((b) => b.id),
      ),
    ).toBe(g);
  });
});

describe('the store', () => {
  it('sells upgrades only when there is enough money', () => {
    const poor = newGame();
    expect(buy(poor, 'pizza')).toBe(poor);

    const rich = { ...newGame(), money: 10_000 };
    const g = buy(rich, 'pizza');
    expect(g.unlocked).toContain('pizza');
    expect(g.money).toBe(10_000 - UPGRADES.pizza.cost(g.levels.pizza - 1));
  });

  it('adds mold slots when bought, up to eight', () => {
    let g = { ...newGame(), money: 100_000 };
    g = buy(g, 'slots');
    expect(g.mold.slots).toHaveLength(6);
    g = buy(g, 'slots');
    expect(g.mold.slots).toHaveLength(8);
    expect(buy(g, 'slots')).toBe(g);
  });

  it('a better mold widens the perfect band when baking', () => {
    let g = buy({ ...newGame(), money: 100_000 }, 'goodMold');
    g = openLid(closeLid(prepare(g, 0), 0), PERFECT_TO_MS + 1 * S);
    expect(g.tray[0]?.doneness).toBe('perfect');
  });
});

describe('saving', () => {
  it('round-trips the game, including a lid that is still closed', () => {
    const g = closeLid(prepare({ ...newGame(), money: 1234 }, 0), 42);
    expect(load(save(g))).toEqual(g);
  });

  it('keeps waiting customers when the app was closed for a while (#560)', () => {
    // A customer arrives at 0 and waits 50 s+ ; the app is closed at 10 s and reopened an hour later.
    const g = spawnCustomer(newGame(), 0, () => 0);
    const reopened = load(save(g, 10 * S), 3_600 * S + 10 * S);
    expect(reopened.customers[0]?.arrivedAt).toBe(3_600 * S);
    const after = dropImpatient(reopened, 3_600 * S + 11 * S);
    expect(after.customers).toHaveLength(1);
    expect(after.stats.missed).toBe(0);
    expect(after.stats.reputation).toBe(g.stats.reputation);
    expect('savedAt' in reopened).toBe(false);
  });

  it('never pulls customers back in time for a save stamped in the future', () => {
    const g = spawnCustomer(newGame(), 5 * S, () => 0);
    expect(load(save(g, 20 * S), 10 * S).customers[0]?.arrivedAt).toBe(5 * S);
  });

  it('starts a new game for missing, broken or foreign data', () => {
    expect(load(null)).toEqual(newGame());
    expect(load('{oops')).toEqual(newGame());
    expect(load(JSON.stringify({ version: 99 }))).toEqual(newGame());
    expect(load(JSON.stringify({ version: 1, money: 'lots' }))).toEqual(newGame());
  });

  it('rejects saves whose slots, tray or customers are malformed', () => {
    const good = newGame();
    const bad = (patch: object) => load(JSON.stringify({ ...good, ...patch }));
    expect(bad({ mold: { slots: [{ stage: 'lava' }], closedAt: null } })).toEqual(newGame());
    expect(bad({ tray: [{ id: 1, filling: 'mint', doneness: 'perfect' }] })).toEqual(newGame());
    expect(bad({ customers: [{ id: 'x' }] })).toEqual(newGame());
  });
});
