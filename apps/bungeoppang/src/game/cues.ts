import type { GameState } from './types.ts';

/** Moments that get a sound or a buzz. */
export type Cue =
  'close' | 'open' | 'perfect' | 'burnt' | 'sale' | 'customer' | 'pourGood' | 'spill';

/** What just happened between two game states, as feedback cues. */
export function cuesFor(prev: GameState, next: GameState): Cue[] {
  if (prev === next) return [];
  const cues: Cue[] = [];
  if (prev.mold.closedAt === null && next.mold.closedAt !== null) cues.push('close');
  if (prev.mold.closedAt !== null && next.mold.closedAt === null) {
    const b = next.lastBake;
    cues.push(b && b.perfect > 0 ? 'perfect' : b && b.burnt > 0 ? 'burnt' : 'open');
  }
  if (next.stats.sold > prev.stats.sold) cues.push('sale');
  if (next.customers.some((c) => !prev.customers.some((p) => p.id === c.id))) cues.push('customer');
  return cues;
}
