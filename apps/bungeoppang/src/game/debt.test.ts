import { describe, expect, it } from 'vitest';
import { BATTER_COST, canAfford, DEBT_LIMIT, interestOn } from './economy.ts';
import { POUR_FULL_MS } from './pour.ts';
import { load, save } from './save.ts';
import {
  addFilling,
  buy,
  closeLid,
  needsRescue,
  newGame,
  openLid,
  pourInto,
  rescue,
  takeOut,
} from './state.ts';
import type { GameState } from './types.ts';

const broke = (money: number): GameState => ({ ...newGame(), money });
const ready = (g: GameState) =>
  pourInto(addFilling(pourInto(g, 0, POUR_FULL_MS), 0, 'redBean'), 0, POUR_FULL_MS);

describe('borrowing for ingredients', () => {
  it('lets you buy batter and filling into debt, down to the limit', () => {
    expect(canAfford(broke(0), BATTER_COST)).toBe(true);
    expect(canAfford(broke(-DEBT_LIMIT + BATTER_COST), BATTER_COST)).toBe(true);
    expect(canAfford(broke(-DEBT_LIMIT + BATTER_COST - 10), BATTER_COST)).toBe(false);
    const g = ready(broke(0));
    expect(g.mold.slots[0]?.stage).toBe('topped');
    expect(g.money).toBe(-200);
  });

  it('does not lend for the store', () => {
    expect(buy(broke(0), 'sign').levels.sign).toBe(0);
  });

  it('charges interest each bake while in debt', () => {
    expect(interestOn(0)).toBe(0);
    expect(interestOn(500)).toBe(0);
    expect(interestOn(-1_000)).toBe(50);
    expect(interestOn(-100)).toBe(10);
    const g = closeLid(ready(broke(-1_000)), 0);
    // -1,000 - 200 (ingredients) = -1,200 → 5% = 60
    expect(g.money).toBe(-1_260);
    expect(g.mold.interest).toBe(60);
    const paidUp = closeLid(ready(broke(5_000)), 0);
    expect(paidUp.mold.interest ?? 0).toBe(0);
  });

  it('forgets the last bake interest once the debt is paid', () => {
    const inDebt = openLid(closeLid(ready(broke(-1_000)), 0), 9_000);
    expect(inDebt.mold.interest).toBe(60);
    const rich = closeLid(ready({ ...takeOut(inDebt, 0), money: 5_000 }), 0);
    expect(rich.mold.interest ?? 0).toBe(0);
  });

  it('a save in debt loads with the debt (not a fresh game)', () => {
    const g = closeLid(ready(broke(-1_000)), 0);
    const back = load(save(g));
    expect(back.money).toBe(-1_260);
    expect(back.mold.interest).toBe(60);
    expect(load(save({ ...g, money: -10_000_000 })).money).toBe(newGame().money);
  });

  it('only gets stuck past the limit, and then the neighbour helps without wiping the debt', () => {
    expect(needsRescue(broke(0))).toBe(false);
    const stuck = broke(-DEBT_LIMIT);
    expect(needsRescue(stuck)).toBe(true);
    expect(rescue(stuck).money).toBe(-DEBT_LIMIT + 1_000);
  });
});
