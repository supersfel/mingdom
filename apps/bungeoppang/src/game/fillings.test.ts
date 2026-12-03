import { describe, expect, it } from 'vitest';
import { priceOf } from './economy.ts';
import { FILLINGS } from './labels.ts';
import { load, save } from './save.ts';
import { addFilling, buy, newGame, pour, UPGRADES } from './state.ts';

describe('fillings you open with money', () => {
  it('lines up eight fillings, cheapest first', () => {
    expect(FILLINGS).toEqual([
      'redBean',
      'custard',
      'sweetPotato',
      'choco',
      'pizza',
      'cheese',
      'pumpkin',
      'greenTea',
    ]);
  });

  it('sells each new filling once, at a rising price', () => {
    const costs = (['sweetPotato', 'choco', 'pizza', 'cheese', 'pumpkin', 'greenTea'] as const).map(
      (id) => UPGRADES[id].cost(0),
    );
    expect(costs).toEqual([3_000, 5_000, 8_000, 12_000, 15_000, 18_000]);
  });

  it('cannot be used until bought, then works in the mold', () => {
    const g = pour({ ...newGame(), money: 3_250 }, 0); // batter 100, the upgrade 3,000, then 150 of filling
    expect(addFilling(g, 0, 'sweetPotato')).toBe(g);
    const bought = buy(g, 'sweetPotato');
    expect(bought.money).toBe(150);
    expect(bought.unlocked).toContain('sweetPotato');
    expect(addFilling(bought, 0, 'sweetPotato').mold.slots[0]).toMatchObject({
      stage: 'filled',
      filling: 'sweetPotato',
    });
  });

  it('sells pricier breads for pricier fillings', () => {
    const perfect = (filling: (typeof FILLINGS)[number]) =>
      priceOf({ id: 1, filling, doneness: 'perfect' });
    const prices = FILLINGS.map(perfect);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(perfect('cheese')).toBe(1440);
  });

  it('keeps older saves that do not know the new fillings yet', () => {
    const {
      sweetPotato: _s,
      choco: _c,
      cheese: _ch,
      ...oldLevels
    } = {
      ...newGame().levels,
      pizza: 1,
    };
    const old = {
      ...newGame(),
      money: 4321,
      unlocked: ['redBean', 'custard', 'pizza'],
      levels: oldLevels,
    };
    const g = load(JSON.stringify(old));
    expect(g.money).toBe(4321);
    expect(g.unlocked).toEqual(['redBean', 'custard', 'pizza']);
    expect(g.levels).toMatchObject({ pizza: 1, sweetPotato: 0, choco: 0, cheese: 0 });
  });

  it('round-trips a save with every filling open', () => {
    const g = { ...newGame(), unlocked: [...FILLINGS] };
    expect(load(save(g))).toEqual(g);
  });
});
