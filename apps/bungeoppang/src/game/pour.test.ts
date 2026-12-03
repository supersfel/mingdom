import { describe, expect, it } from 'vitest';
import { BATTER_COST, DEBT_LIMIT, payFor, priceOf } from './economy.ts';
import { load, save } from './save.ts';
import { addFilling, closeLid, newGame, openLid, pourInto } from './state.ts';
import { GOOD_FROM, POUR_FULL_MS, SPILL_FROM, levelZone, pourCue, slotLevel } from './pour.ts';
import { slotLabel } from './labels.ts';
import type { Bread, GameState } from './types.ts';

const S = 1000;
const ms = (level: number) => Math.round(level * POUR_FULL_MS);

/** Pours the bottom layer, adds red bean, pours the top layer. */
const make = (bottom: number, topLayer: number, g: GameState = newGame()) =>
  pourInto(addFilling(pourInto(g, 0, ms(bottom)), 0, 'redBean'), 0, ms(topLayer));

const bakeOne = (g: GameState): Bread => {
  const baked = openLid(closeLid(g, 0), 9 * S);
  const bread = baked.tray.at(-1);
  if (!bread) throw new Error('nothing baked');
  return bread;
};

describe('pouring batter from the kettle', () => {
  it('the level rises with how long you pour, and the first drop pays for the batter', () => {
    const g = pourInto(newGame(), 0, ms(0.5));
    expect(g.mold.slots[0]).toMatchObject({ stage: 'batter' });
    expect(slotLevel(g.mold.slots[0])).toBeCloseTo(0.5, 2);
    expect(g.money).toBe(newGame().money - BATTER_COST);
    // Pouring more into the same cavity tops it up without paying again.
    const more = pourInto(g, 0, ms(0.5));
    expect(slotLevel(more.mold.slots[0])).toBeCloseTo(1, 2);
    expect(more.money).toBe(g.money);
  });

  it('zones: too little, just right, overflowing (wings)', () => {
    expect(levelZone(0.4)).toBe('thin');
    expect(levelZone(0.9)).toBe('good');
    expect(levelZone(1.3)).toBe('wings');
  });

  it('pouring over the filling covers it (the top layer)', () => {
    const g = make(1, 0.9);
    expect(g.mold.slots[0]).toMatchObject({ stage: 'topped', filling: 'redBean' });
  });

  it('cannot pour without money for batter, or while the lid is shut', () => {
    const poor = { ...newGame(), money: -DEBT_LIMIT };
    expect(pourInto(poor, 0, ms(1))).toBe(poor);
    const shut = closeLid(make(1, 1), 0);
    expect(pourInto(shut, 1, ms(1))).toBe(shut);
  });

  it('labels say how full it is', () => {
    expect(slotLabel(pourInto(newGame(), 0, ms(1)).mold.slots[0]!)).toBe('반죽');
    expect(slotLabel(pourInto(newGame(), 0, ms(0.3)).mold.slots[0]!)).toBe('반죽 (조금)');
    expect(slotLabel(pourInto(newGame(), 0, ms(1.4)).mold.slots[0]!)).toBe('반죽 (넘침)');
  });
});

describe('what the pour does to the bread', () => {
  it('just right: a plain bread', () => {
    const bread = bakeOne(make(1, 1));
    expect(bread.wings).toBeFalsy();
    expect(bread.thin).toBeFalsy();
  });

  it('overflowing bakes a crispy square edge, sold at the normal price', () => {
    const bread = bakeOne(make(1, 1.4));
    expect(bread.wings).toBe(true);
    const plain = { ...bread, wings: false };
    expect(priceOf(bread)).toBe(priceOf(plain));
  });

  it('too little batter makes a thin bread that sells for less', () => {
    const bread = bakeOne(make(0.4, 1));
    expect(bread.thin).toBe(true);
    expect(priceOf(bread)).toBeLessThan(priceOf({ ...bread, thin: false }));
    const order = {
      id: 1,
      filling: 'redBean' as const,
      count: 1,
      arrivedAt: 0,
      patienceMs: 1,
      face: 0,
    };
    expect(payFor(order, [bread]).ok).toBe(true);
  });

  it('a saved pour survives a reload', () => {
    const g = pourInto(newGame(), 2, ms(1.3));
    expect(slotLevel(load(save(g)).mold.slots[2])).toBeCloseTo(1.3, 2);
  });
});

describe('feel while pouring', () => {
  it('a tick when the level reaches just right, a double tick when it starts to spill', () => {
    expect(pourCue(0.3, 0.4)).toBeNull();
    expect(pourCue(GOOD_FROM - 0.05, GOOD_FROM + 0.05)).toBe('pourGood');
    expect(pourCue(0.9, 1.0)).toBeNull();
    expect(pourCue(SPILL_FROM - 0.05, SPILL_FROM + 0.05)).toBe('spill');
    expect(pourCue(SPILL_FROM + 0.05, SPILL_FROM + 0.1)).toBeNull();
  });
});

describe('pouring speed', () => {
  it('a just-right layer takes under a second, with time enough to let go in the sweet spot', () => {
    expect(GOOD_FROM * POUR_FULL_MS).toBeLessThan(600);
    expect(POUR_FULL_MS).toBeLessThanOrEqual(800);
    expect((SPILL_FROM - GOOD_FROM) * POUR_FULL_MS).toBeGreaterThanOrEqual(350);
  });
});
