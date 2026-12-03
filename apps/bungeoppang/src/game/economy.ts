import { regularTip } from './regulars.ts';
import type { Bread, Doneness, Filling, Order } from './types.ts';

export const BASE_PRICE: Record<Filling, number> = {
  redBean: 500,
  custard: 700,
  sweetPotato: 800,
  choco: 900,
  pizza: 1000,
  cheese: 1200,
  pumpkin: 1300,
  greenTea: 1400,
};
const MULTIPLIER: Record<Doneness, number> = { perfect: 1.2, raw: 0.5, overdone: 0.5, burnt: 0 };
const TIP_PER_PERFECT = 100;

const round10 = (n: number) => Math.round(n / 10) * 10;

/** A thin bread sells for less. (A crispy edge sells at the normal price but builds reputation.) */
const THIN_MULTIPLIER = 0.7;

export function priceOf(bread: Bread): number {
  if (bread.doneness === 'burnt') return 0;
  const base = BASE_PRICE[bread.filling] * MULTIPLIER[bread.doneness];
  return round10(bread.thin ? base * THIN_MULTIPLIER : base);
}

/** What a customer pays for these breads; `ok` is false when the order is not met. */
/** Extra tip from a customer who got the edge (or no edge) they asked for. */
export const PREF_TIP = 100;

/** A mistake: not baked just right, or no batter on top. Throw it away; never sell it. */
export const isFlawed = (b: Bread) =>
  b.doneness !== 'perfect' || b.open === true || b.hollow === true;

/** Right filling and the edge they asked for, good or not. */
export function matches(order: Order, b: Bread): boolean {
  // A hollow bread looks like any filling from outside.
  if (!b.hollow && b.filling !== order.filling) return false;
  if (order.edge === 'with') return b.wings === true;
  if (order.edge === 'without') return !b.wings;
  return true;
}

/** The bread is one this customer will take. */
export function fits(order: Order, b: Bread): boolean {
  if (b.filling !== order.filling || isFlawed(b)) return false;
  if (order.edge === 'with') return b.wings === true;
  if (order.edge === 'without') return !b.wings;
  return true;
}

/** Each level of the secret sauce adds this much to what breads sell for. */
export const SAUCE_STEP = 0.15;

export function payFor(
  order: Order,
  breads: Bread[],
  sauce = 0,
  regular = 0,
  priceMul = 1,
): { ok: boolean; pay: number; tip: number; angry?: boolean } {
  const ok = breads.length === order.count && breads.every((b) => fits(order, b));
  // What they asked for, but with mistakes in it: they will not pay and they will not be quiet.
  const angry =
    !ok &&
    breads.length === order.count &&
    breads.every((b) => matches(order, b)) &&
    breads.some(isFlawed);
  if (!ok) return angry ? { ok: false, pay: 0, tip: 0, angry } : { ok: false, pay: 0, tip: 0 };
  const pay = round10(
    breads.reduce((sum, b) => sum + priceOf(b), 0) * (1 + SAUCE_STEP * sauce) * priceMul,
  );
  const tip =
    (breads.every((b) => b.doneness === 'perfect') ? TIP_PER_PERFECT * breads.length : 0) +
    (order.edge ? PREF_TIP * breads.length : 0) +
    (order.bulk ? BULK_TIP * breads.length : 0) +
    regularTip(regular, breads.length);
  return { ok, pay, tip };
}

/** Bonus per bread for a big order (단체 주문). */
export const BULK_TIP = 150;

/** Money in the till on day one, enough for the first few rounds of batter and filling. */
export const START_MONEY = 3_000;
/** Batter for one cavity, including the top layer poured over the filling. */
export const BATTER_COST = 100;
/**
 * Ingredients can be bought on credit down to this much debt, so an upgrade never leaves the
 * shop unable to bake. The store never lends.
 */
export const DEBT_LIMIT = 3_000;
/** Interest on the debt, paid each time the lid closes (at least 10원). */
export const INTEREST_RATE = 0.05;

/** There is money (or credit) for an ingredient that costs `cost`. */
export const canAfford = (g: { money: number }, cost: number) => g.money - cost >= -DEBT_LIMIT;

/** Interest due on this balance (0 when not in debt). */
export const interestOn = (money: number) =>
  money < 0 ? Math.max(10, Math.round((-money * INTEREST_RATE) / 10) * 10) : 0;

/** The extra batter that runs over the edge of a cavity (paid once, as it spills). */
export const SPILL_COST = 50;
/** Filling for one cavity: about a fifth of what the bread sells for. */
export const FILLING_COST: Record<Filling, number> = {
  redBean: 100,
  custard: 150,
  sweetPotato: 150,
  choco: 200,
  pizza: 250,
  cheese: 300,
  pumpkin: 320,
  greenTea: 340,
};
