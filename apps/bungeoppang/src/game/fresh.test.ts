import { describe, expect, it } from 'vitest';
import { addFilling, closeLid, freshIn, newGame, openLid, pour, takeOut, top } from './state.ts';
import { load, save } from './save.ts';
import type { GameState } from './types.ts';

const S = 1000;
const topped = (g: GameState, i: number) => top(addFilling(pour(g, i), i, 'redBean'), i);

describe('fresh breads in the mold', () => {
  it('stay in their cavity after opening, while also counting as stock', () => {
    let g = topped(topped(newGame(), 0), 2);
    g = openLid(closeLid(g, 0), 30 * S);
    expect(g.tray).toHaveLength(2);
    expect(freshIn(g, 0)?.doneness).toBe('perfect');
    expect(freshIn(g, 1)).toBeNull();
    expect(freshIn(g, 2)?.id).toBe(g.tray[1]?.id);
  });

  it('leave the mold when taken out, and pouring is blocked until then', () => {
    let g = openLid(closeLid(topped(newGame(), 0), 0), 30 * S);
    expect(pour(g, 0)).toBe(g);
    g = takeOut(g, 0);
    expect(freshIn(g, 0)).toBeNull();
    expect(g.tray).toHaveLength(1);
    expect(pour(g, 0).mold.slots[0]?.stage).toBe('batter');
  });

  it('disappear from the cavity once sold', () => {
    const g = openLid(closeLid(topped(newGame(), 0), 0), 30 * S);
    expect(freshIn({ ...g, tray: [] }, 0)).toBeNull();
  });

  it('are taken out automatically when the lid closes again', () => {
    let g = openLid(closeLid(topped(newGame(), 0), 0), 30 * S);
    g = topped(g, 1);
    g = closeLid(g, 40 * S);
    expect(freshIn(g, 0)).toBeNull();
  });

  it('survive a save and old saves without them still load', () => {
    const g = openLid(closeLid(topped(newGame(), 0), 0), 30 * S);
    expect(freshIn(load(save(g)), 0)?.doneness).toBe('perfect');
    const old = JSON.parse(save(newGame()));
    delete old.mold.fresh;
    expect(load(JSON.stringify(old)).mold.fresh).toEqual([]);
    old.mold.fresh = ['x'];
    expect(load(JSON.stringify(old))).toEqual(newGame());
  });
});
