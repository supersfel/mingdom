import { describe, expect, it } from 'vitest';
import { BULK_TIP, payFor, priceOf } from './economy.ts';
import { load, save } from './save.ts';
import { BULK_CHANCE, newGame, REP_PER_BULK, serve, spawnCustomer } from './state.ts';
import type { Bread, GameState, Order } from './types.ts';

/** A random source that answers from a list, then keeps the last value. */
const seq = (values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)] ?? 0;
};
const bulkOrder = (count = 6): Order => ({
  id: 9,
  filling: 'redBean',
  count,
  arrivedAt: 0,
  patienceMs: 200_000,
  face: 0,
  bulk: true,
});
const breads = (n: number): Bread[] =>
  Array.from({ length: n }, (_, i) => ({ id: 100 + i, filling: 'redBean', doneness: 'perfect' }));

describe('a special customer with a big order', () => {
  // filling, count, face, wish, edge?, then: bulk?, how many
  const spawnBulk = (g: GameState = newGame(), many = 0.5) =>
    spawnCustomer(g, 0, seq([0.1, 0.1, 0.1, 0.1, 0.1, 0.999, many]));

  it('comes now and then, asking for five to eight breads and waiting longer', () => {
    expect(BULK_CHANCE).toBeGreaterThan(0);
    expect(BULK_CHANCE).toBeLessThanOrEqual(0.1);
    const g = spawnBulk();
    const c = g.customers[0];
    expect(c?.bulk).toBe(true);
    expect(c?.count).toBeGreaterThanOrEqual(5);
    expect(c?.count).toBeLessThanOrEqual(8);
    expect(c?.edge).toBeUndefined();
    expect(c?.patienceMs).toBeGreaterThanOrEqual(150_000);
    expect(spawnBulk(newGame(), 0).customers[0]?.count).toBe(5);
    expect(spawnBulk(newGame(), 0.999).customers[0]?.count).toBe(8);
  });

  it('never two at once', () => {
    const second = spawnBulk(spawnBulk());
    expect(second.customers).toHaveLength(2);
    expect(second.customers.filter((c) => c.bulk)).toHaveLength(1);
  });

  it('pays a bonus for every bread and lifts the reputation', () => {
    const b = breads(6);
    const paid = payFor(bulkOrder(), b);
    expect(paid.ok).toBe(true);
    const normal = payFor({ ...bulkOrder(), bulk: false }, b);
    expect(paid.tip - normal.tip).toBe(BULK_TIP * 6);
    const fresh = newGame();
    const g = {
      ...fresh,
      tray: b,
      customers: [bulkOrder()],
      stats: { ...fresh.stats, goalHit: true },
    };
    const after = serve(
      g,
      9,
      b.map((x) => x.id),
    );
    expect(after.money).toBe(g.money + paid.pay + paid.tip);
    expect(paid.pay).toBe(6 * priceOf(b[0]!));
    expect(after.stats.reputation).toBe(6 + REP_PER_BULK);
  });

  it('survives a save', () => {
    const g = { ...newGame(), customers: [bulkOrder()] };
    expect(load(save(g)).customers[0]?.bulk).toBe(true);
  });
});
