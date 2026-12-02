import type { Doneness } from './types.ts';

// Short bands so one fold-and-unfold is a quick, tense round (balance from play feedback).
export const PERFECT_FROM_MS = 6_000;
export const PERFECT_TO_MS = 12_000;
export const BURNT_AT_MS = 18_000;

/** How well a bread is baked after the lid stayed closed for `closedMs`. */
export function judge(closedMs: number, perfectBonusMs = 0): Doneness {
  if (!Number.isFinite(closedMs) || closedMs < PERFECT_FROM_MS) return 'raw';
  if (closedMs < PERFECT_TO_MS + perfectBonusMs) return 'perfect';
  if (closedMs < BURNT_AT_MS + perfectBonusMs) return 'overdone';
  return 'burnt';
}

export interface Gauge {
  /** Whole seconds since the lid closed. */
  seconds: number;
  doneness: Doneness;
  /** Needle position, 0 (just closed) to 1 (burnt). */
  at: number;
  /** Where the perfect window starts and ends on the same 0..1 scale. */
  perfectFrom: number;
  perfectTo: number;
}

/** Everything the baking timer needs to draw itself. */
export function bakeGauge(closedMs: number, perfectBonusMs = 0): Gauge {
  const ms = Number.isFinite(closedMs) ? Math.max(0, closedMs) : 0;
  const end = BURNT_AT_MS + perfectBonusMs;
  return {
    seconds: Math.floor(ms / 1000),
    doneness: judge(ms, perfectBonusMs),
    at: Math.min(1, ms / end),
    perfectFrom: PERFECT_FROM_MS / end,
    perfectTo: (PERFECT_TO_MS + perfectBonusMs) / end,
  };
}
