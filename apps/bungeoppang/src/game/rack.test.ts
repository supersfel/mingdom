import { describe, expect, it } from 'vitest';
import { rackSummary } from './rack.ts';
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
