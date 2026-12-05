import type { Place, PlaceSlot } from './places.ts';

const GAP = 20; // minutes to get from one place to the next when we don't know where they are

/**
 * Rough door-to-door minutes between two places (walk + subway + waiting), from their cited
 * positions: 8 min + 6 min per km, rounded to 5, kept between 10 and 60. Flat 20 when unknown.
 */
export function travelMinutes(from: Place, to: Place): number {
  if (!from.coord || !to.coord) return GAP;
  const rad = Math.PI / 180;
  const dLat = (to.coord.lat - from.coord.lat) * rad;
  const dLng = (to.coord.lng - from.coord.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(from.coord.lat * rad) * Math.cos(to.coord.lat * rad) * Math.sin(dLng / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h));
  return Math.min(60, Math.max(10, Math.round((8 + 6 * km) / 5) * 5));
}
const SLOT_EARLIEST: Record<PlaceSlot, number> = {
  morning: 0,
  midday: 11 * 60 + 30,
  afternoon: 13 * 60,
  evening: 17 * 60,
  night: 19 * 60,
};

export const timeText = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export const toMinutes = (clock: string) => {
  const [h, m] = clock.split(':');
  return Number(h) * 60 + Number(m);
};

/** The open–close range that applies on a date, read from the published hours text (null if none). */
export function hoursOn(
  text: string | undefined,
  date: string,
): { open: number; close: number } | null {
  if (!text) return null;
  const ranges = [...text.matchAll(/(\d{1,2}:\d{2})\s*[–~-]\s*(\d{1,2}:\d{2})/g)];
  if (!ranges.length) return null;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  const pick = weekend && text.includes('주말') && ranges[1] ? ranges[1] : ranges[0]!;
  return { open: toMinutes(pick[1]!), close: toMinutes(pick[2]!) };
}

export interface Row {
  id: string;
  /** Minutes since midnight. An estimate: stay times are rough, not official. */
  start: number;
  end: number;
  warn?: string;
  /** Estimated minutes to get here from the previous place (absent for the first). */
  travel?: number;
}

/** A day's visiting order as a timetable: stays, time-of-day, opening hours, and a gap to move. */
export function scheduleDay(
  ids: readonly string[],
  places: readonly Place[],
  date: string,
  startAt: string,
  busy: readonly { start: number; end: number }[] = [],
): Row[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const rows: Row[] = [];
  let cursor = toMinutes(startAt);
  let prev: Place | null = null;
  for (const id of ids) {
    const place = byId.get(id);
    if (!place) continue;
    const travel = prev ? travelMinutes(prev, place) : 0;
    cursor += travel;
    const hours = hoursOn(place.hours, date);
    let start = Math.max(cursor, SLOT_EARLIEST[place.slot ?? 'afternoon'], hours?.open ?? 0);
    const stay = place.stay ?? 90;
    // Don't overlap a fixed thing (a train, the check-in): start after it instead.
    for (const block of [...busy].sort((x, y) => x.start - y.start))
      if (start < block.end && start + stay > block.start) start = block.end + GAP;
    const end = start + stay;
    const row: Row = { id, start, end };
    if (prev) row.travel = travel;
    if (hours && end > hours.close)
      row.warn = `${timeText(hours.close)}에 문을 닫아요 — 시간이 모자랄 수 있어요`;
    rows.push(row);
    cursor = end;
    prev = place;
  }
  return rows;
}
