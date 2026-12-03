import type { GameState } from './types.ts';

/** Moments that get a sound or a buzz. */
export type Cue =
  | 'close'
  | 'open'
  | 'perfect'
  | 'burnt'
  | 'sale'
  | 'customer'
  | 'pourGood'
  | 'spill'
  /** Batter hits the hot iron: 치이익. */
  | 'sear'
  /** A spoon of filling drops in. */
  | 'plop'
  /** A baked bread lifted out of its cavity. */
  | 'pop'
  /** Today's goal reached. */
  | 'goal'
  /** A customer handed a mistake. */
  | 'angry';

/** What just happened between two game states, as feedback cues. */
export function cuesFor(prev: GameState, next: GameState): Cue[] {
  if (prev === next) return [];
  const cues: Cue[] = [];
  if (prev.mold.closedAt === null && next.mold.closedAt !== null) cues.push('close');
  if (prev.mold.closedAt !== null && next.mold.closedAt === null) {
    const b = next.lastBake;
    cues.push(b && b.perfect > 0 ? 'perfect' : b && b.burnt > 0 ? 'burnt' : 'open');
  }
  const stageOf = (g: GameState, i: number) => g.mold.slots[i]?.stage;
  if (prev.mold.slots.some((s, i) => s.stage === 'batter' && stageOf(next, i) === 'filled'))
    cues.push('plop');
  const lifted = prev.mold.fresh.some(
    (id, i) =>
      typeof id === 'number' &&
      next.mold.fresh[i] == null &&
      next.mold.closedAt === null &&
      stageOf(prev, i) === stageOf(next, i),
  );
  if (lifted && prev.mold.closedAt === null) cues.push('pop');
  if (next.stats.sold > prev.stats.sold) cues.push('sale');
  if (!prev.stats.goalHit && next.stats.goalHit) cues.push('goal');
  if ((next.stats.angry ?? 0) > (prev.stats.angry ?? 0)) cues.push('angry');
  if (next.customers.some((c) => !prev.customers.some((p) => p.id === c.id))) cues.push('customer');
  return cues;
}

/** How loud the sizzle is, by where the bake stands (0 = just closed, 1 = about to burn). */
export function sizzleLevel(at: number): number {
  return 0.4 + 0.6 * Math.min(1, Math.max(0, at));
}
