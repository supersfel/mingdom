import { describe, expect, it } from 'vitest';
import { load, save } from './save.ts';
import { newGame, UPGRADES } from './state.ts';

// #562: a save with a level past the upgrade's top showed "4단계 / 2" in the store.
describe('loading upgrade levels', () => {
  it('caps a level above the top at the top', () => {
    const g = newGame();
    const text = save({ ...g, levels: { ...g.levels, slots: 4 } });
    expect(load(text).levels.slots).toBe(UPGRADES.slots.maxLevel);
  });

  it('turns a negative or fractional level into a whole level in range', () => {
    const g = newGame();
    const text = save({ ...g, levels: { ...g.levels, fire: -2, sign: 1.7 } });
    const levels = load(text).levels;
    expect(levels.fire).toBe(0);
    expect(levels.sign).toBe(1);
  });

  it('keeps levels that are already valid', () => {
    const g = newGame();
    const text = save({ ...g, levels: { ...g.levels, slots: 1 } });
    expect(load(text).levels.slots).toBe(1);
  });
});

// #562: "(4 → 6 → 8칸)" broke so "칸)" fell onto its own line in the store.
describe('upgrade descriptions', () => {
  it('keep each number run in parentheses on one line (no breakable spaces)', () => {
    for (const u of Object.values(UPGRADES)) {
      for (const run of u.description.match(/\([^)]*→[^)]*\)/g) ?? []) {
        expect(run, u.name).not.toMatch(/ /);
      }
    }
  });
});
