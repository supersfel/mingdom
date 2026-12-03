import { describe, expect, it } from 'vitest';
import { BATTER_COST, DEBT_LIMIT, FILLING_COST, START_MONEY } from './economy.ts';
import { load, save } from './save.ts';
import {
  addFilling,
  ashIn,
  closeLid,
  dropImpatient,
  freshIn,
  needsRescue,
  newGame,
  openLid,
  pauseCustomers,
  pour,
  RESCUE_MONEY,
  rescue,
  spawnCustomer,
  takeOut,
  top,
} from './state.ts';
import type { GameState } from './types.ts';

const S = 1000;
const topped = (g: GameState, i: number) => top(addFilling(pour(g, i), i, 'redBean'), i);

describe('ingredients cost money', () => {
  it('starts with money to buy the first batter', () => {
    expect(newGame().money).toBe(START_MONEY);
    expect(START_MONEY).toBeGreaterThan(0);
  });

  it('charges batter when pouring and the filling when adding it', () => {
    let g = pour(newGame(), 0);
    expect(g.money).toBe(START_MONEY - BATTER_COST);
    g = addFilling(g, 0, 'custard');
    expect(g.money).toBe(START_MONEY - BATTER_COST - FILLING_COST.custard);
    // Topping uses the same batter: no extra charge.
    expect(top(g, 0).money).toBe(g.money);
  });

  it('costs more for pricier fillings', () => {
    expect(FILLING_COST.redBean).toBeLessThan(FILLING_COST.cheese);
  });

  it('cannot pour or fill past the debt limit', () => {
    const broke = { ...newGame(), money: -DEBT_LIMIT + BATTER_COST - 10 };
    expect(pour(broke, 0)).toBe(broke);
    const poured = { ...pour(newGame(), 0), money: -DEBT_LIMIT + FILLING_COST.redBean - 10 };
    expect(addFilling(poured, 0, 'redBean')).toBe(poured);
  });

  it('still earns on a perfect bread after paying for it', () => {
    const cost = BATTER_COST + FILLING_COST.redBean;
    expect(600 - cost).toBeGreaterThan(0);
  });
});

describe('running out of money', () => {
  const broke = (g: Partial<GameState> = {}): GameState => ({
    ...newGame(),
    money: -DEBT_LIMIT,
    ...g,
  });

  it('needs help only when nothing can be baked or sold', () => {
    expect(needsRescue(broke())).toBe(true);
    expect(needsRescue(newGame())).toBe(false);
    expect(needsRescue(broke({ tray: [{ id: 1, filling: 'redBean', doneness: 'perfect' }] }))).toBe(
      false,
    );
    const baking = { ...topped(newGame(), 0), money: -DEBT_LIMIT };
    expect(needsRescue(baking)).toBe(false);
  });

  it('a burnt bread left on the rack does not count as something to sell', () => {
    expect(needsRescue(broke({ tray: [{ id: 1, filling: 'redBean', doneness: 'burnt' }] }))).toBe(
      true,
    );
  });

  it('lends enough to start again', () => {
    expect(rescue(broke()).money).toBe(-DEBT_LIMIT + RESCUE_MONEY);
    const fine = newGame();
    expect(rescue(fine)).toBe(fine);
  });
});

describe('burnt breads', () => {
  const burnt = () => openLid(closeLid(topped(topped(newGame(), 0), 1), 0), 60 * S);
  /** A save from before #156, when burnt breads stayed in the cavity as ash. */
  const oldAsh = (): GameState => {
    const g = newGame();
    return { ...g, mold: { ...g.mold, fresh: ['ash', null] } };
  };

  it('come out to the rack like any other mistake, to be thrown away by hand', () => {
    const g = burnt();
    expect(g.tray.map((b) => b.doneness)).toEqual(['burnt', 'burnt']);
    expect(ashIn(g, 0)).toBe(false);
    expect(freshIn(g, 0)?.doneness).toBe('burnt');
    expect(g.lastBake?.burnt).toBe(2);
  });

  it('ash from an old save must be swept out before pouring again', () => {
    let g = oldAsh();
    expect(pour(g, 0)).toBe(g);
    g = takeOut(g, 0);
    expect(ashIn(g, 0)).toBe(false);
    expect(pour(g, 0).mold.slots[0]?.stage).toBe('batter');
  });

  it('survive a save', () => {
    expect(ashIn(load(save(oldAsh())), 0)).toBe(true);
  });
});

describe('customers wait while the mold is shut', () => {
  it('pausing moves their arrival forward so no patience is lost', () => {
    let g = spawnCustomer(newGame(), 0, () => 0);
    const patience = g.customers[0]?.patienceMs ?? 0;
    g = pauseCustomers(g, patience);
    expect(dropImpatient(g, patience + 1).customers).toHaveLength(1);
  });

  it('does nothing without customers', () => {
    const g = newGame();
    expect(pauseCustomers(g, 5 * S)).toBe(g);
  });
});
