import { fits, matches } from './economy.ts';
import { PICK_ORDER } from './state.ts';
import type { Bread, Order } from './types.ts';

/**
 * The paper bag for one customer (#158). It only holds ids: the breads stay on the rack's books
 * until the bag is handed over, so closing it loses nothing.
 */
export type BagReject = 'wrong' | 'full';

/** Puts a bread in the bag; tells why not when it is the wrong one or the bag is full. */
export function bagAdd(
  order: Order,
  tray: readonly Bread[],
  ids: readonly number[],
  id: number,
): { ids: number[]; reject?: BagReject } {
  const bread = tray.find((b) => b.id === id);
  if (!bread || ids.includes(id)) return { ids: [...ids] };
  if (ids.length >= order.count) return { ids: [...ids], reject: 'full' };
  // What they did not order is turned away at the bag; a mistake with the right look is let in
  // (that is the player's trap to notice), and the customer will say so.
  if (!matches(order, bread)) return { ids: [...ids], reject: 'wrong' };
  return { ids: [...ids, id] };
}

/** Takes breads out again, keeping the order of the rest. */
export const bagRemove = (ids: readonly number[], id: number) => ids.filter((x) => x !== id);

/** Keeps what is still on the rack (a bread may have been thrown away meanwhile). */
export const bagKeep = (tray: readonly Bread[], ids: readonly number[]) =>
  ids.filter((id) => tray.some((b) => b.id === id));

/** Enough breads, and all of them ones the customer will pay for. */
export function bagReady(order: Order, tray: readonly Bread[], ids: readonly number[]): boolean {
  if (ids.length !== order.count) return false;
  return ids.every((id) => {
    const b = tray.find((x) => x.id === id);
    return !!b && fits(order, b);
  });
}

/** Tops the bag up with the best breads that fit (just right first); keeps what is already in. */
export function bagFill(order: Order, tray: readonly Bread[], ids: readonly number[]): number[] {
  const have = ids.slice(0, order.count);
  const more = tray
    .filter((b) => !have.includes(b.id) && fits(order, b))
    .sort((a, b) => (PICK_ORDER[a.doneness] ?? 9) - (PICK_ORDER[b.doneness] ?? 9))
    .slice(0, order.count - have.length)
    .map((b) => b.id);
  return [...have, ...more];
}
