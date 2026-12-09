import type { Course } from './course.ts';

/**
 * What to pack before leaving (#349). Each trip brings a starter list; the user adds their own
 * (saved as `pack` entries). Ticks live in the course under `packed`, so they sync like ♥ picks.
 */
export interface PackItem {
  id: string;
  text: string;
  /** Why it matters on this trip, in a few words. */
  why?: string;
}

export interface PackRow {
  /** `pack:<trip item id>` or `u:<entry id>`. */
  id: string;
  text: string;
  why?: string;
  mine: boolean;
  /** For items I added: the entry to delete. */
  entryId?: string;
}

export const PACKED = 'packed';

export function packList(
  base: readonly PackItem[],
  mine: readonly { id: string; title: string }[],
): PackRow[] {
  return [
    ...base.map((i) => ({
      id: `pack:${i.id}`,
      text: i.text,
      ...(i.why ? { why: i.why } : {}),
      mine: false,
    })),
    ...mine
      .map((e) => ({ id: `u:${e.id}`, text: e.title.trim(), mine: true, entryId: e.id }))
      .filter((r) => r.text),
  ];
}

export const packedOf = (course: Course): string[] => course[PACKED] ?? [];

export function togglePacked(course: Course, id: string): Course {
  const ticked = packedOf(course);
  const next = ticked.includes(id) ? ticked.filter((x) => x !== id) : [...ticked, id];
  const { [PACKED]: _old, ...rest } = course;
  return next.length ? { ...rest, [PACKED]: next } : rest;
}

export function packProgress(
  list: readonly PackRow[],
  course: Course,
): { done: number; total: number } {
  const ticked = new Set(packedOf(course));
  return { done: list.filter((r) => ticked.has(r.id)).length, total: list.length };
}
