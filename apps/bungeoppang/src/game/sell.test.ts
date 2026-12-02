import { describe, expect, it } from 'vitest';
import { discard, newGame, pickFor } from './state.ts';
import type { Bread, GameState, Order } from './types.ts';

const bread = (
  id: number,
  doneness: Bread['doneness'],
  filling: Bread['filling'] = 'redBean',
): Bread => ({
  id,
  filling,
  doneness,
});
const order = (count: number, filling: Order['filling'] = 'redBean'): Order => ({
  id: 99,
  filling,
  count,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 0,
});

describe('pickFor (choosing breads for a customer)', () => {
  const tray = [
    bread(1, 'raw'),
    bread(2, 'burnt'),
    bread(3, 'perfect'),
    bread(4, 'perfect', 'custard'),
    bread(5, 'overdone'),
  ];

  it('prefers perfect breads of the right filling, never burnt ones', () => {
    expect(pickFor(order(1), tray)).toEqual([3]);
    expect(pickFor(order(3), tray)).toEqual([3, 1, 5]);
  });

  it('returns null when there are not enough', () => {
    expect(pickFor(order(4), tray)).toBeNull();
    expect(pickFor(order(2, 'pizza'), tray)).toBeNull();
  });
});

describe('discard', () => {
  it('throws away the chosen breads', () => {
    const g: GameState = { ...newGame(), tray: [bread(1, 'burnt'), bread(2, 'perfect')] };
    expect(discard(g, [1]).tray.map((b) => b.id)).toEqual([2]);
  });
});
