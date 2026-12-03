import { describe, expect, it } from 'vitest';
import { rackSummary, stackRack } from './rack.ts';
import type { Bread } from './types.ts';

const b = (id: number, patch: Partial<Bread> = {}): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  ...patch,
});

describe('rackSummary (what is on the rack, at a glance)', () => {
  it('counts sellable breads per filling, in menu order, with crispy edges noted', () => {
    const s = rackSummary([
      b(1, { filling: 'custard' }),
      b(2),
      b(3, { wings: true }),
      b(4, { doneness: 'raw' }),
      b(5, { filling: 'custard', open: true }),
    ]);
    expect(s.kinds).toEqual([
      { filling: 'redBean', count: 2, edge: 1 },
      { filling: 'custard', count: 1, edge: 0 },
    ]);
    expect(s.mistakes).toBe(2);
  });

  it('is empty for an empty rack', () => {
    expect(rackSummary([])).toEqual({ kinds: [], mistakes: 0 });
  });
});

describe('stackRack (same breads piled up as one)', () => {
  it('groups identical breads, keeping the order of first appearance', () => {
    const stacks = stackRack([
      b(1),
      b(2, { filling: 'custard' }),
      b(3),
      b(4, { wings: true }),
      b(5),
      b(6, { doneness: 'burnt' }),
      b(7, { doneness: 'burnt' }),
    ]);
    expect(stacks.map((s) => s.breads.map((x) => x.id))).toEqual([[1, 3, 5], [2], [4], [6, 7]]);
  });

  it('keeps a hollow or open-top bread apart from a good one of the same filling', () => {
    const stacks = stackRack([
      b(1),
      b(2, { open: true }),
      b(3, { hollow: true }),
      b(4, { thin: true }),
    ]);
    expect(stacks).toHaveLength(4);
  });

  it('is empty for an empty rack', () => {
    expect(stackRack([])).toEqual([]);
  });
});
