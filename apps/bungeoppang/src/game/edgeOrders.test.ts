import { describe, expect, it } from 'vitest';
import { payFor } from './economy.ts';
import { load, save } from './save.ts';
import { edgeChance, newGame, pickFor, serve, spawnCustomer } from './state.ts';
import type { Bread, GameState, Order } from './types.ts';

const order = (edge?: Order['edge'], count = 1): Order => ({
  id: 9,
  filling: 'redBean',
  count,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 0,
  ...(edge ? { edge } : {}),
});
const bread = (id: number, wings: boolean): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  ...(wings ? { wings: true } : {}),
});
/** A random source that answers from a list, then keeps the last value. */
const seq = (values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)] ?? 0;
};

describe('customers who care about the crispy edge', () => {
  it('show up now and then, more often at a well-known shop', () => {
    const plain = newGame();
    const famous = { ...plain, stats: { ...plain.stats, reputation: 100 } };
    expect(edgeChance(plain)).toBeGreaterThan(0);
    expect(edgeChance(famous)).toBeGreaterThan(edgeChance(plain));
    expect(edgeChance(famous)).toBeLessThanOrEqual(0.3);
  });

  it('ask for "with" or "without" when the dice say so', () => {
    // filling, count, face, wish, then: edge?, which one
    const withEdge = spawnCustomer(newGame(), 0, seq([0.1, 0.1, 0.1, 0.1, 0.999, 0.2]));
    expect(withEdge.customers[0]?.edge).toBe('with');
    const without = spawnCustomer(newGame(), 0, seq([0.1, 0.1, 0.1, 0.1, 0.999, 0.8]));
    expect(without.customers[0]?.edge).toBe('without');
    const any = spawnCustomer(newGame(), 0, seq([0.1, 0.1, 0.1, 0.1, 0.1]));
    expect(any.customers[0]?.edge).toBeUndefined();
  });

  it('only take the kind they asked for, and tip a little for it', () => {
    expect(payFor(order('with'), [bread(1, false)]).ok).toBe(false);
    expect(payFor(order('without'), [bread(1, true)]).ok).toBe(false);
    const happy = payFor(order('with'), [bread(1, true)]);
    const plain = payFor(order(), [bread(1, true)]);
    expect(happy.ok).toBe(true);
    expect(happy.tip).toBeGreaterThan(plain.tip);
  });

  it('get the right breads picked for them', () => {
    const tray = [bread(1, false), bread(2, true)];
    expect(pickFor(order('with'), tray)).toEqual([2]);
    expect(pickFor(order('without'), tray)).toEqual([1]);
    expect(pickFor(order('with', 2), tray)).toBeNull();
  });

  it('are served like anyone else', () => {
    const g: GameState = { ...newGame(), tray: [bread(1, true)], customers: [order('with')] };
    expect(serve(g, 9, [1]).customers).toHaveLength(0);
  });

  it('survive a reload; a broken wish is dropped', () => {
    const g = { ...newGame(), customers: [order('without')] };
    expect(load(save(g)).customers[0]?.edge).toBe('without');
    const bad = JSON.parse(save(g));
    bad.customers[0].edge = 'sideways';
    expect(load(JSON.stringify(bad)).customers).toHaveLength(0);
  });
});
