import { describe, expect, it } from 'vitest';
import { load, save } from './save.ts';
import { maxCustomers, newGame, spawnCustomer } from './state.ts';
import type { GameState } from './types.ts';

const signed = (sign: number): GameState => {
  const g = newGame();
  return { ...g, levels: { ...g.levels, sign } };
};
const fill = (g: GameState, n: number) => {
  for (let i = 0; i < n; i++) g = spawnCustomer(g, i, () => 0.1);
  return g;
};

describe('a longer line of customers', () => {
  it('takes four orders at first, and more as the sign grows', () => {
    expect(maxCustomers(signed(0))).toBe(4);
    expect(maxCustomers(signed(2))).toBe(5);
    expect(maxCustomers(signed(6))).toBe(7);
    expect(fill(signed(6), 10).customers).toHaveLength(7);
  });

  it('keeps a long line through a save', () => {
    const g = fill(signed(6), 7);
    expect(load(save(g)).customers).toHaveLength(7);
  });
});
