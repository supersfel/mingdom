import { placeStatus, type Place } from './places.ts';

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

export function daysUsing(course: Course, id: string): string[] {
  return Object.keys(course)
    .filter((date) => course[date]?.includes(id))
    .sort();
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
    const kept = ids.filter((id): id is string => typeof id === 'string' && isKnown(id));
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
