import type { Bread, Doneness, Filling, Order } from './types.ts';

export const BASE_PRICE: Record<Filling, number> = {
  redBean: 500,
  custard: 700,
  sweetPotato: 800,
  choco: 900,
  pizza: 1000,
  cheese: 1200,
};
const MULTIPLIER: Record<Doneness, number> = { perfect: 1.2, raw: 0.5, overdone: 0.5, burnt: 0 };
const TIP_PER_PERFECT = 100;

const round10 = (n: number) => Math.round(n / 10) * 10;

export function priceOf(bread: Bread): number {
  return round10(BASE_PRICE[bread.filling] * MULTIPLIER[bread.doneness]);
}

/** What a customer pays for these breads; `ok` is false when the order is not met. */
export function payFor(order: Order, breads: Bread[]): { ok: boolean; pay: number; tip: number } {
  const ok =
    breads.length === order.count &&
    breads.every((b) => b.filling === order.filling && b.doneness !== 'burnt');
  if (!ok) return { ok: false, pay: 0, tip: 0 };
  const pay = breads.reduce((sum, b) => sum + priceOf(b), 0);
  const tip = breads.every((b) => b.doneness === 'perfect') ? TIP_PER_PERFECT * breads.length : 0;
  return { ok, pay, tip };
}
