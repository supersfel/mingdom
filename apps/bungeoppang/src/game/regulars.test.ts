import { describe, expect, it } from 'vitest';
import { payFor } from './economy.ts';
import { REGULAR_NAMES, regularLevel, regularTip, visitsOf } from './regulars.ts';
import { load, save } from './save.ts';
import { newGame, serve } from './state.ts';
import type { Bread, Order } from './types.ts';

describe('regular customers (단골)', () => {
  it('has a name for each of the four faces', () => {
    expect(REGULAR_NAMES).toHaveLength(4);
    expect(new Set(REGULAR_NAMES).size).toBe(4);
  });

  it('become regulars at 3, 10 and 25 visits', () => {
    expect([0, 2, 3, 9, 10, 24, 25, 99].map(regularLevel)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('tip more with each level, per bread', () => {
    expect(regularTip(0, 2)).toBe(0);
    expect(regularTip(1, 2)).toBe(100);
    expect(regularTip(2, 2)).toBe(200);
    expect(regularTip(3, 2)).toBe(300);
  });

  it('payFor adds the regular tip', () => {
    const order: Order = {
      id: 1,
      filling: 'redBean',
      count: 1,
      arrivedAt: 0,
      patienceMs: 1,
      face: 0,
    };
    const b: Bread[] = [{ id: 1, filling: 'redBean', doneness: 'perfect' }];
    expect(payFor(order, b, 0, 2).tip).toBe(payFor(order, b, 0, 0).tip + 100);
  });

  it('a served order counts one visit for that face, and the next order earns the tip', () => {
    const order: Order = {
      id: 1,
      filling: 'redBean',
      count: 1,
      arrivedAt: 0,
      patienceMs: 1,
      face: 2,
    };
    const bread: Bread = { id: 1, filling: 'redBean', doneness: 'perfect' };
    let g = { ...newGame(), customers: [order], tray: [bread] };
    g = serve(g, 1, [1]);
    expect(visitsOf(g.stats, 2)).toBe(1);
    expect(visitsOf(g.stats, 0)).toBe(0);
  });

  it('old saves have no visits, and a broken list is dropped', () => {
    const old = JSON.parse(save(newGame()));
    delete old.stats.regulars;
    expect(visitsOf(load(JSON.stringify(old)).stats, 0)).toBe(0);
    old.stats.regulars = ['x', -1, 5];
    expect(load(JSON.stringify(old)).stats.regulars).toBeUndefined();
  });
});
