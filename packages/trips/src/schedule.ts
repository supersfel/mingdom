import type { Place } from './places.ts';
import type { Day, PlanItem } from './plan.ts';
import { scheduleDay, toMinutes, type Row } from './timeline.ts';

/** How long a fixed thing blocks the day when its end is unknown (boarding, check-in). */
const ANCHOR_MINUTES = 30;

/** Transport, lodging and booked things stay put; sightseeing ideas come from my picks instead. */
export const isAnchor = (item: PlanItem): boolean =>
  !!item.fixed || ['flight', 'train', 'bus', 'stay'].includes(item.kind ?? '');

export type TimelineEntry =
  { kind: 'anchor'; time: number; item: PlanItem } | { kind: 'place'; row: Row };

/** One day as a single list: fixed things and my picked places, in time order, without overlaps. */
export function dayTimeline(
  day: Day,
  ids: readonly string[],
  places: readonly Place[],
): TimelineEntry[] {
  const anchors = day.plan
    .filter((item) => isAnchor(item) && /^\d{1,2}:\d{2}$/.test(item.time))
    .map((item) => ({ kind: 'anchor' as const, time: toMinutes(item.time), item }));
  const busy = anchors.map((a) => ({ start: a.time, end: a.time + ANCHOR_MINUTES }));
  const rows = scheduleDay(ids, places, day.date, day.start ?? '09:30', busy).map((row) => ({
    kind: 'place' as const,
    row,
  }));
  const at = (e: TimelineEntry) => (e.kind === 'anchor' ? e.time : e.row.start);
  // Stable sort: anchors were listed first, so they win ties.
  return [...anchors, ...rows].sort((a, b) => at(a) - at(b));
}

/** Places my first plan suggested for the day (picked in one tap with "추천대로 채우기"). */
export const recommendedPlaces = (day: Day): string[] =>
  day.plan.flatMap((item) => (item.place && !isAnchor(item) ? [item.place] : []));
