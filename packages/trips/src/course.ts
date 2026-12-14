import { placeStatus, type Place, type PlaceArea, type PlaceSlot } from './places.ts';
import { distanceKm } from './timeline.ts';

/** The user's chosen course: for each date (YYYY-MM-DD), place ids in visiting order. */
export type Course = Record<string, string[]>;

export interface CourseWarning {
  placeId: string;
  kind: 'closed' | 'check';
  text: string;
}

export function addToDay(course: Course, date: string, id: string): Course {
  const ids = course[date] ?? [];
  return ids.includes(id) ? course : { ...course, [date]: [...ids, id] };
}

export function removeFromDay(course: Course, date: string, id: string): Course {
  const ids = (course[date] ?? []).filter((x) => x !== id);
  const { [date]: _gone, ...rest } = course;
  return ids.length ? { ...rest, [date]: ids } : rest;
}

/** Move one place `delta` steps (-1 earlier, +1 later); stays put at the ends. */
export function moveInDay(course: Course, date: string, id: string, delta: -1 | 1): Course {
  const ids = [...(course[date] ?? [])];
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return course;
  [ids[from], ids[to]] = [ids[to]!, ids[from]!];
  return { ...course, [date]: ids };
}

/** Put one place at `index` of its day (clamped): where a drag ends. */
export function moveToIndex(course: Course, date: string, id: string, index: number): Course {
  const ids = [...(course[date] ?? [])];
  const from = ids.indexOf(id);
  if (from < 0) return course;
  const to = Math.max(0, Math.min(ids.length - 1, index));
  if (to === from) return course;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return { ...course, [date]: ids };
}

/** Move a place to the end of another day (keeps ♥ picks and everything else). */
export function moveToDay(
  course: Course,
  from: string,
  to: string,
  id: string,
  places?: readonly Place[],
): Course {
  if (from === to) return course;
  const without = removeFromDay(course, from, id);
  return places ? placeInDay(without, to, id, places) : addToDay(without, to, id);
}

export function daysUsing(course: Course, id: string): string[] {
  return Object.keys(course)
    .filter((date) => date !== PICKS && !date.startsWith(THEME) && course[date]?.includes(id))
    .sort();
}

// ── Picks and themes live next to the day lists, under reserved keys ──
const PICKS = 'picks';
const THEME = 'theme:';
const isDate = (key: string) => /^\d{4}-\d{2}-\d{2}$/.test(key);
const AREAS: readonly PlaceArea[] = ['nagoya', 'shirakawa', 'gero'];
const AREA_LABEL: Record<PlaceArea, string> = {
  nagoya: '나고야',
  shirakawa: '시라카와고',
  gero: '게로',
};
const SLOT_ORDER: Record<PlaceSlot, number> = {
  morning: 0,
  midday: 1,
  afternoon: 2,
  evening: 3,
  night: 4,
};

export const areaLabel = (area: PlaceArea) => AREA_LABEL[area];

/** Places I tapped ♥ on, in the order I picked them. */
export function picksOf(course: Course): string[] {
  return course[PICKS] ?? [];
}

export function togglePick(course: Course, id: string): Course {
  const picks = picksOf(course);
  const next = picks.includes(id) ? picks.filter((x) => x !== id) : [...picks, id];
  const { [PICKS]: _old, ...rest } = course;
  return next.length ? { ...rest, [PICKS]: next } : rest;
}

/** Where a day goes: Nagoya unless I said Shirakawa-go or Gero. */
/** Where a day goes: what the user chose, else the trip's own plan for that day, else Nagoya. */
export function themeOf(course: Course, date: string, fallback: PlaceArea = 'nagoya'): PlaceArea {
  const value = course[THEME + date]?.[0];
  return AREAS.find((a) => a === value) ?? fallback;
}

export function setTheme(course: Course, date: string, area: PlaceArea): Course {
  const { [THEME + date]: _old, ...rest } = course;
  return { ...rest, [THEME + date]: [area] };
}

/** Time available for sightseeing on a date, in minutes (0 = travel day, nothing planned). */
export interface DayBudget {
  date: string;
  minutes: number;
  /** The trip's own destination for the day (used until the user picks one). */
  area?: PlaceArea;
}

const stayOf = (p: Place) => p.stay ?? 90;
const slotOf = (p: Place) => SLOT_ORDER[p.slot ?? 'afternoon'];

export interface Placement {
  course: Course;
  /** Why it could not be placed, in plain Korean; null when it was. */
  reason: string | null;
}

/** Puts one picked place on the best day: right area, open, enough time, least busy; ordered by time of day. */
export function autoPlace(
  course: Course,
  place: Place,
  days: readonly DayBudget[],
  places: readonly Place[],
): Placement {
  const byId = new Map(places.map((p) => [p.id, p]));
  const used = (date: string) =>
    (course[date] ?? []).reduce((sum, id) => sum + (byId.get(id) ? stayOf(byId.get(id)!) : 90), 0);
  const usable = days.filter(
    (d) => d.minutes > 0 && themeOf(course, d.date, d.area) === place.area,
  );
  if (!usable.length)
    return {
      course,
      reason: `${AREA_LABEL[place.area]}로 가는 날이 없어요. 일정 탭에서 날짜의 행선지를 바꿔 주세요.`,
    };
  const open = usable.filter((d) => placeStatus(place, d.date).kind !== 'closed');
  if (!open.length) return { course, reason: '갈 수 있는 날이 모두 휴관이에요.' };
  const fits = open.filter((d) => used(d.date) + stayOf(place) <= d.minutes);
  if (!fits.length)
    return { course, reason: '그날들 시간이 모자라요. 다른 곳을 빼거나 날을 늘려 주세요.' };
  const best = fits.reduce((a, b) => (used(b.date) < used(a.date) ? b : a));
  return { course: placeInDay(course, best.date, place.id, places), reason: null };
}

/**
 * Put a place into a day where it fits: after earlier times of day, before later ones, and
 * within its own time of day at the spot that adds the least walking (사용자 2026-12-10).
 */
export function placeInDay(
  course: Course,
  date: string,
  id: string,
  places: readonly Place[],
): Course {
  const byId = new Map(places.map((p) => [p.id, p]));
  const place = byId.get(id);
  const ids = (course[date] ?? []).filter((x) => x !== id);
  if (!place) return { ...course, [date]: [...ids, id] };
  let last = ids.length;
  while (last > 0 && slotOf(byId.get(ids[last - 1]!) ?? place) > slotOf(place)) last--;
  let first = last;
  while (first > 0 && slotOf(byId.get(ids[first - 1]!) ?? place) === slotOf(place)) first--;
  ids.splice(cheapestSpot(ids, place, first, last, byId), 0, id);
  return { ...course, [date]: ids };
}

const legKm = (a: Place | undefined, b: Place | undefined) =>
  (a && b ? distanceKm(a, b) : null) ?? 0;

/** Index in [first, last] where adding `place` lengthens the route least. Ties keep it later. */
function cheapestSpot(
  ids: readonly string[],
  place: Place,
  first: number,
  last: number,
  byId: ReadonlyMap<string, Place>,
): number {
  let best = last;
  let bestCost = Infinity;
  for (let i = first; i <= last; i++) {
    const before = byId.get(ids[i - 1] ?? '');
    const after = byId.get(ids[i] ?? '');
    const cost = legKm(before, place) + legKm(place, after) - legKm(before, after);
    if (cost < bestCost - 1e-9 || (Math.abs(cost - bestCost) < 1e-9 && i > best)) {
      best = i;
      bestCost = cost;
    }
  }
  return best;
}

/**
 * "동선 정리": keep each time of day together (morning → night) and, inside one, go to the
 * nearest next place each time, starting from where the day already starts.
 */
export function tidyDay(course: Course, date: string, places: readonly Place[]): Course {
  const byId = new Map(places.map((p) => [p.id, p]));
  const ids = course[date] ?? [];
  const known = ids.filter((id) => byId.has(id));
  const bySlot = new Map<number, string[]>();
  for (const id of known) {
    const s = slotOf(byId.get(id)!);
    bySlot.set(s, [...(bySlot.get(s) ?? []), id]);
  }
  const out: string[] = [];
  for (const slot of [...bySlot.keys()].sort((a, b) => a - b)) {
    const left = [...bySlot.get(slot)!];
    let here = out.length ? byId.get(out.at(-1)!) : undefined;
    if (!here) ((here = byId.get(left.shift()!)!), out.push(here.id));
    while (left.length) {
      const from: Place = here;
      left.sort((a, b) => legKm(from, byId.get(a)) - legKm(from, byId.get(b)));
      here = byId.get(left.shift()!)!;
      out.push(here.id);
    }
  }
  const unknown = ids.filter((id) => !byId.has(id));
  return { ...course, [date]: [...out, ...unknown] };
}

/** ♥ a place: remember the pick and drop it on the best day right away. */
export function pickPlace(
  course: Course,
  place: Place,
  days: readonly DayBudget[],
  places: readonly Place[],
): Placement {
  return autoPlace(
    picksOf(course).includes(place.id) ? course : togglePick(course, place.id),
    place,
    days,
    places,
  );
}

/** Un-♥: forget the pick and take the place off every day. */
export function unpickPlace(course: Course, id: string): Course {
  let next = picksOf(course).includes(id) ? togglePick(course, id) : course;
  for (const key of Object.keys(next)) if (isDate(key)) next = removeFromDay(next, key, id);
  return next;
}

/** Picks that are not on any day yet, each with the reason (closed, no time, no trip that way). */
export function unplaced(
  course: Course,
  days: readonly DayBudget[],
  places: readonly Place[],
): { id: string; why: string }[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const onDays = new Set(
    Object.keys(course)
      .filter(isDate)
      .flatMap((d) => course[d] ?? []),
  );
  return picksOf(course)
    .filter((id) => !onDays.has(id) && byId.has(id))
    .map((id) => ({
      id,
      why: autoPlace(course, byId.get(id)!, days, places).reason ?? '아직 안 들어갔어요.',
    }));
}

/** Rebuilds all day lists from the picks (themes and picks are kept; manual order is not). */
export function autoCourse(
  course: Course,
  days: readonly DayBudget[],
  places: readonly Place[],
): { course: Course; left: { id: string; why: string }[] } {
  const byId = new Map(places.map((p) => [p.id, p]));
  const kept = Object.fromEntries(Object.entries(course).filter(([key]) => !isDate(key)));
  let next: Course = kept;
  const left: { id: string; why: string }[] = [];
  for (const id of picksOf(course)) {
    const place = byId.get(id);
    if (!place) continue;
    const placed = autoPlace(next, place, days, places);
    next = placed.course;
    if (placed.reason) left.push({ id, why: placed.reason });
  }
  return { course: next, left };
}

/** Reads a saved course; anything malformed or unknown is dropped instead of crashing. */
export function parseCourse(
  raw: string | null,
  known: ReadonlySet<string> | ((id: string) => boolean),
): Course {
  const isKnown = typeof known === 'function' ? known : (id: string) => known.has(id);
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const course: Course = {};
  for (const [date, ids] of Object.entries(data)) {
    if (!Array.isArray(ids)) continue;
    if (date.startsWith(THEME)) {
      const area = ids.find((a) => AREAS.includes(a as PlaceArea));
      if (area) course[date] = [area as string];
      continue;
    }
    // The chosen hotel ("stay:<night>": [hotel id, 'booked'?]) is not a place: keep it as written,
    // or the hotel choice is lost when this phone's copy is sent up (#475).
    const kept = ids.filter(
      (id): id is string =>
        typeof id === 'string' && (date.startsWith('stay:') ? id.length <= 80 : isKnown(id)),
    );
    if (kept.length) course[date] = [...new Set(kept)];
  }
  return course;
}

/** Places in a day's course that are closed (or unconfirmed) on that date. */
export function courseWarnings(
  course: Course,
  places: readonly Place[],
  date: string,
): CourseWarning[] {
  const byId = new Map(places.map((p) => [p.id, p]));
  const warnings: CourseWarning[] = [];
  for (const id of course[date] ?? []) {
    const place = byId.get(id);
    if (!place) continue;
    const status = placeStatus(place, date);
    if (status.kind !== 'open') warnings.push({ placeId: id, kind: status.kind, text: status.why });
  }
  return warnings;
}

export const dayBudgets = (
  days: readonly { date: string; minutes?: number; area?: PlaceArea }[],
): DayBudget[] =>
  days.map((d) => ({
    date: d.date,
    minutes: d.minutes ?? 600,
    ...(d.area ? { area: d.area } : {}),
  }));

/** Lists where order does not matter, so two screens' additions and removals can both stand. */
const SET_KEYS = new Set(['picks', 'packed']);

/**
 * The course another screen saved (`server`), with only what this screen changed since it last
 * agreed with the server (`base` → `mine`) laid on top (#483). Nothing the other screen did is lost
 * unless this screen changed the same day or hotel; picks and packing ticks merge item by item.
 */
export function mergeCourse(server: Course, base: Course, mine: Course): Course {
  const out: Course = { ...server };
  const same = (a?: string[], b?: string[]) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    const was = base[key] ?? [];
    const now = mine[key] ?? [];
    if (same(was, now)) continue;
    let next: string[];
    if (SET_KEYS.has(key)) {
      const added = now.filter((id) => !was.includes(id));
      const removed = new Set(was.filter((id) => !now.includes(id)));
      next = [...new Set([...(server[key] ?? []), ...added])].filter((id) => !removed.has(id));
      // Same order as mine where I have it, then the other screen's extras.
      next.sort((a, b) => {
        const ia = now.indexOf(a);
        const ib = now.indexOf(b);
        return (ia < 0 ? Infinity : ia) - (ib < 0 ? Infinity : ib);
      });
    } else next = now;
    if (next.length) out[key] = next;
    else delete out[key];
  }
  return out;
}
