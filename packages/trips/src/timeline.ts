import type { Place, PlaceSlot } from './places.ts';

const GAP = 20; // minutes to get from one place to the next when we don't know where they are
/** A pick is not pushed to end after this (22:00): later than that is not a real plan (#710). */
const DAY_END = 22 * 60;

/**
 * Rough door-to-door minutes between two places (walk + subway + waiting), from their cited
 * positions: 8 min + 6 min per km, rounded to 5, kept between 10 and 60. Flat 20 when unknown.
 */
export function distanceKm(from: Place, to: Place): number | null {
  if (!from.coord || !to.coord) return null;
  const rad = Math.PI / 180;
  const dLat = (to.coord.lat - from.coord.lat) * rad;
  const dLng = (to.coord.lng - from.coord.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(from.coord.lat * rad) * Math.cos(to.coord.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export type TravelMode = 'walk' | 'transit' | 'unknown';

/**
 * How to get from one place to the next: on foot under 1 km (straight line × 1.3 at 80 m a
 * minute, plus a few minutes, rounded to 5), otherwise the subway estimate below.
 */
export function travelLeg(from: Place, to: Place): { minutes: number; mode: TravelMode } {
  const km = distanceKm(from, to);
  if (km === null) return { minutes: GAP, mode: 'unknown' };
  if (km <= 1)
    return { minutes: Math.max(5, Math.round((3 + (km * 1300) / 80) / 5) * 5), mode: 'walk' };
  return { minutes: travelMinutes(from, to), mode: 'transit' };
}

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
  const ranges = dayRanges(text, date);
  if (!ranges.length) return null;
  return { open: toMinutes(ranges[0]![0]), close: toMinutes(ranges.at(-1)![1]) };
}

/** That day's open–close ranges in minutes (lunch and dinner apart), empty if unknown. */
export function rangesOn(
  text: string | undefined,
  date: string,
): { open: number; close: number }[] {
  return dayRanges(text, date).map(([o, c]) => ({ open: toMinutes(o), close: toMinutes(c) }));
}

/** That day's ranges as text, e.g. "11:00–14:30 · 16:30–20:30" (lunch and dinner), or null. */
export function hoursText(text: string | undefined, date: string): string | null {
  const ranges = dayRanges(text, date);
  return ranges.length ? ranges.map(([o, c]) => `${o}–${c}`).join(' · ') : null;
}

/**
 * The open–close pairs that apply on a date. With "…주말 …" in the text, ranges before 주말 are
 * the weekday ones and ranges after it the weekend ones (#401: split lunch/dinner hours).
 */
function dayRanges(text: string | undefined, date: string): [string, string][] {
  if (!text) return [];
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  // Segments split by " · "; one starting with a day label applies to those days, and segments
  // without a label follow the label before them ("평일 11:00–14:30 · 16:30–20:30").
  let days: number[] | null = null;
  const all: [string, string, number[] | null][] = [];
  for (const seg of text.split(' · ')) {
    const label = DAY_LABELS.find(([re]) => re.test(seg.trim()));
    if (label) days = label[1];
    for (const m of seg.matchAll(/(\d{1,2}:\d{2})\s*[–~-]\s*(\d{1,2}:\d{2})/g))
      all.push([pad(m[1]!), pad(m[2]!), days]);
  }
  const today = all.filter(([, , d]) => d?.includes(weekday));
  const plain = all.filter(([, , d]) => !d);
  const use = today.length ? today : plain.length ? plain : all;
  return use.map(([o, c]) => [o, c]);
}
/** Day labels in published hours, most specific first. 0 = Sunday. */
const DAY_LABELS: [RegExp, number[]][] = [
  [/^평일/, [1, 2, 3, 4, 5]],
  [/^(주말|토·일|토일)/, [0, 6]],
  [/^토/, [6]],
  [/^일/, [0]],
];
const pad = (clock: string) => clock.padStart(5, '0');

export interface Row {
  id: string;
  /** Minutes since midnight. An estimate: stay times are rough, not official. */
  start: number;
  end: number;
  warn?: string;
  /** Estimated minutes to get here from the previous place (absent for the first). */
  travel?: number;
  /** How that leg goes: on foot, by subway, or unknown (no positions). */
  travelMode?: TravelMode;
  /** No room left that day (starts after 22:00 or ends past midnight): shown without a time (#712). */
  overflow?: boolean;
}

/** A day's visiting order as a timetable: stays, time-of-day, opening hours, and a gap to move. */
export function scheduleDay(
  ids: readonly string[],
  places: readonly Place[],
  date: string,
  startAt: string,
  busy: readonly { start: number; end: number }[] = [],
  /** Earliest start per place, instead of its time of day (a pick filling a "pick one" line). */
  earliest: ReadonlyMap<string, number> = new Map(),
): Row[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const sortedBusy = [...busy].sort((x, y) => x.start - y.start);
  const rows: Row[] = [];
  let cursor = toMinutes(startAt);
  let prev: Place | null = null;
  for (const id of ids) {
    const place = byId.get(id);
    if (!place) continue;
    const leg = prev ? travelLeg(prev, place) : null;
    const travel = leg?.minutes ?? 0;
    cursor += travel;
    const hours = hoursOn(place.hours, date);
    const first = Math.max(
      cursor,
      earliest.get(id) ?? SLOT_EARLIEST[place.slot ?? 'afternoon'],
      hours?.open ?? 0,
    );
    const stay = place.stay ?? 90;
    // Don't overlap a fixed thing (a train, the check-in): start after it instead…
    let start = first;
    for (const block of sortedBusy)
      if (start < block.end && start + stay > block.start) start = block.end + GAP;
    // …unless that only leaves time after closing or late at night (#710: 23:35–25:35). Then it
    // keeps its first time and says it overlaps, so I can shorten or drop something myself.
    const clash = start !== first && start + stay > Math.min(hours?.close ?? DAY_END, DAY_END);
    if (clash) start = first;
    const end = start + stay;
    const row: Row = { id, start, end };
    if (leg) {
      row.travel = travel;
      row.travelMode = leg.mode;
    }
    if (start >= DAY_END || end > 24 * 60) {
      row.overflow = true;
      row.warn = '하루에 다 못 들어가요 — 다른 날로 옮기거나 빼요';
    } else if (clash) row.warn = '다른 일정과 시간이 겹쳐요';
    else if (hours && end > hours.close)
      row.warn = `${timeText(hours.close)}에 문을 닫아요 — 시간이 모자랄 수 있어요`;
    rows.push(row);
    cursor = end;
    prev = place;
  }
  return rows;
}
