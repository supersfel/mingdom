import { describe, expect, it } from 'vitest';
import { bagAdd, bagFill, bagKeep, bagReady, bagRemove } from './bag.ts';
import type { Bread, Order } from './types.ts';

const b = (id: number, patch: Partial<Bread> = {}): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  ...patch,
});
const order = (patch: Partial<Order> = {}): Order => ({
  id: 9,
  filling: 'redBean',
  count: 2,
  arrivedAt: 0,
  patienceMs: 1,
  face: 0,
  ...patch,
});

describe('putting breads in the bag', () => {
  const tray = [b(1), b(2), b(3), b(4, { filling: 'custard' }), b(5, { doneness: 'burnt' })];

  it('takes the right ones, one at a time', () => {
    expect(bagAdd(order(), tray, [], 1).ids).toEqual([1]);
    expect(bagAdd(order(), tray, [1], 2).ids).toEqual([1, 2]);
  });

  it('turns away another filling, and says it is the wrong one', () => {
    expect(bagAdd(order(), tray, [], 4)).toEqual({ ids: [], reject: 'wrong' });
  });

  it('turns away a bread once the bag is full', () => {
    expect(bagAdd(order(), tray, [1, 2], 3)).toEqual({ ids: [1, 2], reject: 'full' });
  });

  it('ignores the same bread twice', () => {
    expect(bagAdd(order(), tray, [1], 1)).toEqual({ ids: [1] });
  });

  it('lets a mistake with the right look in (the baker should have noticed), but it is not ready', () => {
    const r = bagAdd(order({ count: 1 }), tray, [], 5);
    expect(r.ids).toEqual([5]);
    expect(bagReady(order({ count: 1 }), tray, [5])).toBe(false);
  });

  it('respects the edge wish: a bread without the edge is wrong for "with"', () => {
    const wings = [b(1, { wings: true }), b(2)];
    expect(bagAdd(order({ edge: 'with' }), wings, [], 2).reject).toBe('wrong');
    expect(bagAdd(order({ edge: 'with' }), wings, [], 1).ids).toEqual([1]);
  });
});

describe('the bag is ready to hand over', () => {
  const tray = [b(1), b(2), b(3, { doneness: 'raw' })];
  it('only when it holds the whole order, all of it sellable', () => {
    expect(bagReady(order(), tray, [1])).toBe(false);
    expect(bagReady(order(), tray, [1, 2])).toBe(true);
    expect(bagReady(order(), tray, [1, 3])).toBe(false);
  });
  it('taking one out opens a place again', () => {
    expect(bagRemove([1, 2], 1)).toEqual([2]);
  });
  it('forgets breads that are gone from the rack', () => {
    expect(bagKeep(tray, [1, 99, 3])).toEqual([1, 3]);
  });
});

describe('filling the bag for you', () => {
  it('picks just-right breads first and keeps what is already in', () => {
    const tray = [b(1, { doneness: 'raw' }), b(2), b(3), b(4)];
    expect(bagFill(order({ count: 3 }), tray, [])).toEqual([2, 3, 4]);
    expect(bagFill(order({ count: 2 }), tray, [3])).toEqual([3, 2]);
  });
  it('fills as far as it can when there are not enough', () => {
    expect(bagFill(order({ count: 3 }), [b(1)], [])).toEqual([1]);
  });
});
