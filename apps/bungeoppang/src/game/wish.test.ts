import { describe, expect, it } from 'vitest';
import { FILLINGS } from './labels.ts';
import {
  buy,
  closeLid,
  dropImpatient,
  isWish,
  newGame,
  openLid,
  pour,
  addFilling,
  serve,
  spawnCustomer,
  top,
} from './state.ts';

const rng = (values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};
// filling, count, face, wish roll, which locked filling
const WISH = [0.1, 0.1, 0.1, 0.99, 0.0];
const NO_WISH = [0.1, 0.1, 0.1, 0.5];

describe('customers who want a filling you have not opened yet', () => {
  it('sometimes ask for a locked filling, and wait less', () => {
    const g = spawnCustomer(newGame(), 0, rng(WISH));
    const order = g.customers[0];
    expect(order?.filling).toBe('sweetPotato');
    expect(isWish(g, order!)).toBe(true);
    expect(order?.patienceMs).toBe(25_000);
  });

  it('are rare: about one customer in twelve', () => {
    // The wish roll must clear 1 - 1/12, so a 0.9 roll is an ordinary customer.
    const g = spawnCustomer(newGame(), 0, rng([0.1, 0.1, 0.1, 0.9]));
    expect(isWish(g, g.customers[0]!)).toBe(false);
  });

  it('mostly ask for what you can bake', () => {
    const g = spawnCustomer(newGame(), 0, rng(NO_WISH));
    expect(g.customers[0]?.filling).toBe('redBean');
    expect(isWish(g, g.customers[0]!)).toBe(false);
  });

  it('never wish once every filling is open', () => {
    const g = spawnCustomer({ ...newGame(), unlocked: [...FILLINGS] }, 0, rng(WISH));
    expect(isWish(g, g.customers[0]!)).toBe(false);
  });

  it('do not count as missed when they leave', () => {
    let g = spawnCustomer(newGame(), 0, rng(WISH));
    g = dropImpatient(g, 30_000);
    expect(g.customers).toHaveLength(0);
    expect(g.stats.missed).toBe(0);
  });

  it('can be served once you buy that filling', () => {
    let g = spawnCustomer({ ...newGame(), money: 3_000 }, 0, rng(WISH));
    const order = g.customers[0]!;
    g = buy(g, 'sweetPotato');
    for (let i = 0; i < order.count; i++) g = top(addFilling(pour(g, i), i, 'sweetPotato'), i);
    g = openLid(closeLid(g, 0), 7_000);
    g = serve(
      g,
      order.id,
      g.tray.map((b) => b.id),
    );
    expect(g.customers).toHaveLength(0);
    expect(g.stats.sold).toBe(order.count);
  });
});
