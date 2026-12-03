import type { Stats } from './types.ts';

/** One regular per customer face. */
export const REGULAR_NAMES = ['민지', '철수 아저씨', '할머니', '꼬마 하준'] as const;

/** Visits needed for regular level 1, 2 and 3. */
export const REGULAR_VISITS = [3, 10, 25] as const;
/** Extra tip per bread at each regular level. */
const TIP_PER_LEVEL = 50;

export const regularLevel = (visits: number) => REGULAR_VISITS.filter((v) => visits >= v).length;
export const regularTip = (level: number, breads: number) => level * TIP_PER_LEVEL * breads;
export const visitsOf = (stats: Stats, face: number) => stats.regulars?.[face] ?? 0;

/** One more visit for this face. */
export const addVisit = (stats: Stats, face: number): number[] => {
  const next = REGULAR_NAMES.map((_, i) => visitsOf(stats, i));
  if (face >= 0 && face < next.length) next[face] = (next[face] ?? 0) + 1;
  return next;
};
