import type { Slot } from './types.ts';

/**
 * Pouring from the kettle: the longer you hold it over a cavity, the higher the batter.
 * Level 1 is a cavity filled to the brim; past SPILL_FROM it runs over the edge into crispy
 * "wings" (날개), like at a real street stall. Each layer (under and over the filling) counts.
 */
export const POUR_FULL_MS = 1_200;
export const GOOD_FROM = 0.75;
export const SPILL_FROM = 1.15;
export const LEVEL_MAX = 1.6;

export type LevelZone = 'thin' | 'good' | 'wings';

export function levelZone(level: number): LevelZone {
  if (level < GOOD_FROM) return 'thin';
  if (level > SPILL_FROM) return 'wings';
  return 'good';
}

export const levelAfter = (level: number, ms: number) =>
  Math.min(LEVEL_MAX, Math.max(0, level + Math.max(0, ms) / POUR_FULL_MS));

/** The bottom layer (old saves without a level count as just right). */
export function slotLevel(slot: Slot | undefined): number {
  if (!slot || slot.stage === 'empty') return 0;
  return slot.level ?? 1;
}

/** The layer poured over the filling. */
export function topLevel(slot: Slot | undefined): number {
  return slot?.stage === 'topped' ? (slot.top ?? 1) : 0;
}

/** The zone that decides the bread: any overflow makes wings, else any short layer makes it thin. */
export function slotZone(slot: Slot | undefined): LevelZone {
  if (!slot || slot.stage === 'empty') return 'good';
  const levels = slot.stage === 'topped' ? [slotLevel(slot), topLevel(slot)] : [slotLevel(slot)];
  if (levels.some((l) => levelZone(l) === 'wings')) return 'wings';
  if (levels.some((l) => levelZone(l) === 'thin')) return 'thin';
  return 'good';
}

/** A tick as the batter reaches "just right", a double tick when it starts to spill over. */
export function pourCue(before: number, after: number): 'pourGood' | 'spill' | null {
  const from = levelZone(before);
  const to = levelZone(after);
  if (from === to) return null;
  if (to === 'good' && from === 'thin') return 'pourGood';
  if (to === 'wings') return 'spill';
  return null;
}
