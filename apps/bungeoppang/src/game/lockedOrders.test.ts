import { describe, expect, it } from 'vitest';
import { load, save } from './save.ts';
import { newGame, spawnCustomer } from './state.ts';
import type { Order } from './types.ts';

const order = (id: number, filling: Order['filling']): Order => ({
  id,
  filling,
  count: 1,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 0,
});

describe('orders only ask for fillings that are open', () => {
  it('never asks for a locked filling, whatever the dice say', () => {
    for (const roll of [0, 0.3, 0.6, 0.99]) {
      const g = spawnCustomer(newGame(), 0, () => roll);
      expect(g.unlocked).toContain(g.customers[0]?.filling);
    }
  });

  it('an old save drops leftover orders for fillings that are not open', () => {
    const g = { ...newGame(), customers: [order(1, 'redBean'), order(2, 'pizza')] };
    const back = load(save(g));
    expect(back.customers.map((c) => c.filling)).toEqual(['redBean']);
  });
});
