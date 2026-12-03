import { describe, expect, it } from 'vitest';
import { addFilling, newGame, pour, spawnCustomer } from './state.ts';
import { load, save } from './save.ts';

describe('custard from the start', () => {
  it('is open in a new game, so you can fill with it and customers order it', () => {
    const g = newGame();
    expect(g.unlocked).toEqual(['redBean', 'custard']);
    expect(addFilling(pour(g, 0), 0, 'custard').mold.slots[0]).toMatchObject({
      stage: 'filled',
      filling: 'custard',
    });
    expect(
      spawnCustomer(
        g,
        0,
        (
          (v) => () =>
            v.shift() ?? 0
        )([0.9, 0.9, 0.9, 0.1]),
      ).customers[0]?.filling,
    ).toBe('custard');
  });

  it('opens for older saves that never bought it', () => {
    const old = {
      ...newGame(),
      unlocked: ['redBean' as const],
      levels: { ...newGame().levels, custard: 0 },
    };
    const g = load(save(old));
    expect(g.unlocked).toContain('custard');
    expect(g.levels.custard).toBe(1);
  });
});
