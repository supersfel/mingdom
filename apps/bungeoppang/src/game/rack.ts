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
