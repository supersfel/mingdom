import { describe, expect, it } from 'vitest';
import { customerEveryMs, newGame, nextCustomerInMs, spawnCustomer } from './state.ts';
import type { GameState } from './types.ts';

// #686: a new game (or an empty line) made the player stare at an empty shop for 15–21 s.
describe('the next customer', () => {
  it('comes within 3 seconds when nobody is waiting', () => {
    const g = newGame();
    expect(customerEveryMs(g)).toBe(15_000);
    expect(nextCustomerInMs(g)).toBe(3_000);
  });

  it('keeps the shorter gap of a famous shop when nobody is waiting', () => {
    const g = newGame();
    const fast: GameState = {
      ...g,
      levels: { ...g.levels, sign: 6 },
      stats: { ...g.stats, reputation: 100 },
    };
    expect(nextCustomerInMs(fast)).toBe(customerEveryMs(fast));
    expect(nextCustomerInMs(fast)).toBeLessThan(3_000);
  });

  it('keeps the usual pace while someone is in line', () => {
    const g = spawnCustomer(newGame(), 0, () => 0.5);
    expect(g.customers).toHaveLength(1);
    expect(nextCustomerInMs(g)).toBe(customerEveryMs(g));
  });
});
