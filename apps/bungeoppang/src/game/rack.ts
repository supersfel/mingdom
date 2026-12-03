import { isFlawed } from './economy.ts';
import { FILLINGS } from './labels.ts';
import type { Bread, Filling } from './types.ts';

export interface RackKind {
  filling: Filling;
  /** Sellable breads of this filling. */
  count: number;
  /** How many of them have the crispy edge. */
  edge: number;
}

/** What the rack holds: sellable breads per filling (menu order) and the mistakes to throw out. */
export function rackSummary(tray: readonly Bread[]): { kinds: RackKind[]; mistakes: number } {
  const kinds: RackKind[] = [];
  let mistakes = 0;
  for (const filling of FILLINGS) {
    const good = tray.filter((x) => x.filling === filling && !isFlawed(x));
    if (good.length > 0)
      kinds.push({ filling, count: good.length, edge: good.filter((x) => x.wings).length });
  }
  for (const x of tray) if (isFlawed(x)) mistakes++;
  return { kinds, mistakes };
}

export interface RackStack {
  /** Same filling, doneness and shape: they look alike on the rack. */
  key: string;
  breads: Bread[];
}

const stackKey = (b: Bread) =>
  [
    b.filling,
    b.doneness,
    b.wings ? 'w' : '',
    b.thin ? 't' : '',
    b.open ? 'o' : '',
    b.hollow ? 'h' : '',
  ].join('|');

/** The rack as piles: identical breads are one stack, in the order the first of each was baked. */
export function stackRack(tray: readonly Bread[]): RackStack[] {
  const stacks = new Map<string, RackStack>();
  for (const b of tray) {
    const key = stackKey(b);
    const s = stacks.get(key);
    if (s) s.breads.push(b);
    else stacks.set(key, { key, breads: [b] });
  }
  return [...stacks.values()];
}
