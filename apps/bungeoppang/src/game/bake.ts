import type { Doneness } from './types.ts';

export const PERFECT_FROM_MS = 20_000;
export const PERFECT_TO_MS = 40_000;
export const BURNT_AT_MS = 60_000;

/** How well a bread is baked after the lid stayed closed for `closedMs`. */
export function judge(closedMs: number, perfectBonusMs = 0): Doneness {
  if (!Number.isFinite(closedMs) || closedMs < PERFECT_FROM_MS) return 'raw';
  if (closedMs < PERFECT_TO_MS + perfectBonusMs) return 'perfect';
  if (closedMs < BURNT_AT_MS + perfectBonusMs) return 'overdone';
  return 'burnt';
}
