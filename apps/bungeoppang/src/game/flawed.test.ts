import { describe, expect, it } from 'vitest';
import { DEBT_LIMIT, isFlawed, payFor } from './economy.ts';
import { POUR_FULL_MS } from './pour.ts';
import {
  addFilling,
  closeLid,
  needsRescue,
  newGame,
  openLid,
  pickFor,
  pourInto,
  REP_PER_ANGRY,
  serve,
} from './state.ts';
import type { Bread, GameState, Order } from './types.ts';

const S = 1_000;
const bread = (id: number, patch: Partial<Bread> = {}): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  ...patch,
});
const order = (count = 1): Order => ({
  id: 9,
  filling: 'redBean',
  count,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 0,
});

describe('flawed breads (mistakes)', () => {
  it('are anything not just right, or with no batter on top', () => {
    expect(isFlawed(bread(1))).toBe(false);
    expect(isFlawed(bread(1, { thin: true }))).toBe(false);
    expect(isFlawed(bread(1, { wings: true }))).toBe(false);
    for (const doneness of ['raw', 'overdone', 'burnt'] as const)
      expect(isFlawed(bread(1, { doneness }))).toBe(true);
    expect(isFlawed(bread(1, { open: true }))).toBe(true);
  });

  it('a cavity never covered with batter bakes into an open-top bread (a mistake to throw away)', () => {
    const filled = addFilling(pourInto(newGame(), 0, POUR_FULL_MS), 0, 'redBean');
    const g = openLid(closeLid(filled, 0), 8 * S);
    expect(g.tray).toHaveLength(1);
    expect(g.tray[0]).toMatchObject({ open: true, filling: 'redBean' });
    expect(g.lastBake?.open).toBe(1);
  });

  it('are never picked for a customer', () => {
    expect(pickFor(order(), [bread(1, { doneness: 'raw' }), bread(2, { open: true })])).toBeNull();
    expect(pickFor(order(), [bread(1, { doneness: 'raw' }), bread(3)])).toEqual([3]);
  });

  it('handed over anyway: the customer storms off, pays nothing, and tells everyone', () => {
    expect(payFor(order(), [bread(1, { doneness: 'raw' })])).toMatchObject({
      ok: false,
      angry: true,
    });
    const g: GameState = {
      ...newGame(),
      money: 500,
      tray: [bread(1, { doneness: 'overdone' })],
      customers: [order()],
      stats: { ...newGame().stats, reputation: 10 },
    };
    const after = serve(g, 9, [1]);
    expect(after.money).toBe(500);
    expect(after.customers).toHaveLength(0);
    expect(after.tray).toHaveLength(0);
    expect(after.stats.reputation).toBe(10 - REP_PER_ANGRY);
    expect(after.stats.angry).toBe(1);
  });

  it('do not count as something left to sell', () => {
    const broke = { ...newGame(), money: -DEBT_LIMIT, tray: [bread(1, { doneness: 'raw' })] };
    expect(needsRescue(broke)).toBe(true);
  });
});
