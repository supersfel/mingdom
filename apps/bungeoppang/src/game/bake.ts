import type { Doneness } from './types.ts';

// Short bands so one fold-and-unfold is a quick, tense round (balance from play feedback).
// These are the plain fire; a stronger fire (store upgrade) scales them all down together.
export const PERFECT_FROM_MS = 6_000;
export const PERFECT_TO_MS = 12_000;
export const BURNT_AT_MS = 18_000;

/** Time bands for a fire whose perfect window opens at `unitMs`: perfect 1x–2x, burnt from 3x. */
export function bands(perfectBonusMs = 0, unitMs = PERFECT_FROM_MS) {
  return { from: unitMs, to: unitMs * 2 + perfectBonusMs, burnt: unitMs * 3 + perfectBonusMs };
}

/** How well a bread is baked after the lid stayed closed for `closedMs`. */
export function judge(closedMs: number, perfectBonusMs = 0, unitMs = PERFECT_FROM_MS): Doneness {
  const b = bands(perfectBonusMs, unitMs);
  if (!Number.isFinite(closedMs) || closedMs < b.from) return 'raw';
  if (closedMs < b.to) return 'perfect';
  if (closedMs < b.burnt) return 'overdone';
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
  /** Milliseconds until the perfect window opens (0 once it has). */
  untilPerfectMs: number;
}

/** Everything the baking timer needs to draw itself. */
export function bakeGauge(closedMs: number, perfectBonusMs = 0, unitMs = PERFECT_FROM_MS): Gauge {
  const ms = Number.isFinite(closedMs) ? Math.max(0, closedMs) : 0;
  const b = bands(perfectBonusMs, unitMs);
  return {
    seconds: Math.floor(ms / 1000),
    doneness: judge(ms, perfectBonusMs, unitMs),
    at: Math.min(1, ms / b.burnt),
    perfectFrom: b.from / b.burnt,
    perfectTo: b.to / b.burnt,
    untilPerfectMs: Math.max(0, b.from - ms),
  };
}
