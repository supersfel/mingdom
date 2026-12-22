import { distanceKm, rangesOn } from './timeline.ts';
import { placeStatus, type Place } from './places.ts';
import type { Day, PlanItem } from './plan.ts';
import { scheduleDay, toMinutes, type Row } from './timeline.ts';

/** How long a fixed thing blocks the day when its end is unknown (boarding, check-in). */
export const ANCHOR_MINUTES = 30;

/**
 * Transport, lodging, booked things and anything that is not a place to visit (lunch, dropping
 * the bags) stay put; sightseeing ideas come from my picks instead (#373: lunch used to vanish).
 */
export const isAnchor = (item: PlanItem): boolean =>
  !!item.fixed || !item.place || ['flight', 'train', 'bus', 'stay'].includes(item.kind ?? '');

export type TimelineEntry =
  { kind: 'anchor'; time: number; item: PlanItem } | { kind: 'place'; row: Row };

/** One day as a single list: fixed things and my picked places, in time order, without overlaps. */
export function dayTimeline(
  day: Day,
  ids: readonly string[],
  places: readonly Place[],
): TimelineEntry[] {
  // A meal line naming a place I picked is that place's row already: one line, not two
  // (사용자 2026-12-17 "중복되는 정보도 있어"). Booked or fixed lines always stay.
  const picked = places.filter((p) => ids.includes(p.id)).map((p) => p.name.split(' (')[0]!);
  const shownAsRow = (item: PlanItem) =>
    item.kind === 'food' &&
    !item.fixed &&
    !item.booking &&
    picked.some((name) => item.title.includes(name));
  const anchors = day.plan
    .filter((item) => isAnchor(item) && /^\d{1,2}:\d{2}$/.test(item.time) && !shownAsRow(item))
    .map((item) => ({ kind: 'anchor' as const, time: toMinutes(item.time), item }));
  // A "pick one" line (갓쇼무라 / 족욕 / 온천 중 하나) that a pick of mine answers is that pick's
  // time, not a busy block: the pick goes there instead of after the whole day (#710).
  const byId = new Map(places.map((p) => [p.id, p]));
  const earliest = new Map<string, number>();
  const filled = new Set<PlanItem>();
  for (const a of anchors) {
    if (a.item.fixed || a.item.booking || !a.item.options?.length) continue;
    const maps = new Set(a.item.options.map((o) => o.map));
    for (const id of ids) {
      const p = byId.get(id);
      if (!p || !maps.has(p.map) || earliest.has(id)) continue;
      earliest.set(id, a.time);
      filled.add(a.item);
    }
  }
  const busy = anchors
    .filter((a) => !filled.has(a.item))
    .map((a) => ({ start: a.time, end: a.time + (a.item.minutes ?? ANCHOR_MINUTES) }));
  // A booked or fixed line that already goes to a place (the bus tour's Shirakawa-go stop) is that
  // visit: picking the place must not add it again after the tour, at night (#682).
  const visited = new Set(anchors.flatMap((a) => (a.item.place ? [a.item.place] : [])));
  const toPlace = visited.size ? ids.filter((id) => !visited.has(id)) : ids;
  const rows = scheduleDay(toPlace, places, day.date, day.start ?? '09:30', busy, earliest).map(
    (row) => ({
      kind: 'place' as const,
      row,
    }),
  );
  const at = (e: TimelineEntry) => (e.kind === 'anchor' ? e.time : e.row.start);
  // Stable sort: anchors were listed first, so they win ties.
  return [...anchors, ...rows].sort((a, b) => at(a) - at(b));
}

/** Places my first plan suggested for the day (picked in one tap with "추천대로 채우기"). */
export const recommendedPlaces = (day: Day): string[] =>
  day.plan.flatMap((item) => (item.place && !isAnchor(item) ? [item.place] : []));

/** Free time worth filling between two things of the day (90+ minutes), after row `after`. */
export interface Gap {
  after: number;
  start: number;
  end: number;
}

export function freeGaps(rows: readonly TimelineEntry[], minimum = 90, dayStart = 0): Gap[] {
  const startOf = (e: TimelineEntry) => (e.kind === 'anchor' ? e.time : e.row.start);
  // A stop takes as long as it says (a 90-minute ryokan dinner), not the default (#487).
  const endOf = (e: TimelineEntry) =>
    e.kind === 'anchor' ? e.time + (e.item.minutes ?? ANCHOR_MINUTES) : e.row.end;
  const gaps: Gap[] = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const start = Math.max(endOf(rows[i]!), dayStart);
    const end = startOf(rows[i + 1]!);
    if (end - start >= minimum) gaps.push({ after: i, start, end });
  }
  return gaps;
}

/** Places to suggest for free time: right area, open that day, not picked yet, short enough. */
export function fillersFor(
  places: readonly Place[],
  picked: readonly string[],
  area: Place['area'],
  date: string,
  minutes: number,
  limit = 3,
  /** When the free time starts: only places still open long enough then (#487). */
  start?: number,
): Place[] {
  const openThen = (p: Place) => {
    if (start === undefined) return true;
    const ranges = rangesOn(p.hours, date);
    if (!ranges.length) return true; // unknown hours: shown, the card says to check
    const stay = Math.min(p.stay ?? 90, minutes);
    return ranges.some(({ open, close }) => Math.max(open, start) + stay <= close);
  };
  return (
    places
      .filter(
        (p) =>
          p.area === area &&
          !picked.includes(p.id) &&
          !p.id.startsWith('u:') &&
          (p.stay ?? 90) <= minutes &&
          placeStatus(p, date).kind !== 'closed' &&
          openThen(p),
      )
      // Sure-open places first; ones that may be closed that day ("확인 필요") after (#366).
      .map((p, i) => ({ p, i, unsure: placeStatus(p, date).kind === 'check' ? 1 : 0 }))
      .sort((a, b) => a.unsure - b.unsure || a.i - b.i)
      .map(({ p }) => p)
      .slice(0, limit)
  );
}

const MEALS: { word: RegExp; slots: Place['slot'][] }[] = [
  { word: /아침|모닝|조식/, slots: ['morning'] },
  { word: /점심|브런치/, slots: ['midday', 'afternoon'] },
  { word: /저녁|야식|석식/, slots: ['evening', 'night'] },
];

/**
 * Restaurants to show under a meal in the day plan (#399): the day's area, open that date, not
 * picked yet, and fitting the meal. None for meals the inn already serves (료칸·숙소 식사).
 */
export function mealIdeas(
  places: readonly Place[],
  picked: readonly string[],
  area: Place['area'],
  date: string,
  title: string,
  limit = 3,
): Place[] {
  if (/료칸|호텔 조식|숙소 (저녁|아침|식사)/.test(title)) return [];
  const meal = MEALS.find((m) => m.word.test(title));
  if (!meal) return [];
  const all = fillersFor(
    places.filter(
      (p) =>
        (p.category === 'food' || p.category === 'cafe') &&
        meal.slots.includes(p.slot ?? 'afternoon') &&
        // Not the restaurant the meal already names ("점심 · 히다규 버거 (바덴바덴)").
        !title.includes(p.name.split(' (')[0]!.trim()),
    ),
    picked,
    area,
    date,
    Infinity,
    Infinity,
  );
  // One 유튜브픽 leads each meal where one fits (#568, 사용자 2026-12-17): open that day, same area.
  const yt = all.find((p) => p.youtube);
  const rest = all.filter((p) => !p.youtube);
  return (yt ? [yt, ...rest] : rest).slice(0, limit);
}

/**
 * The 유튜브픽 to offer beside a meal (#568, 사용자 2026-12-17 "장소 생각해서 언제 먹으면 좋을지"):
 * fits the meal, open that day, closest to where the meal happens. None for the inn's meals or a
 * meal that already is one of them.
 */
export function youtubeNear(
  places: readonly Place[],
  date: string,
  title: string,
  near?: Place,
  /** Already part of the day (another meal, a pick): not offered again. */
  skip: readonly string[] = [],
): Place | undefined {
  if (/료칸|호텔 조식|숙소 (저녁|아침|식사)/.test(title)) return undefined;
  const meal = MEALS.find((m) => m.word.test(title));
  if (!meal) return undefined;
  const all = places.filter((p) => p.youtube);
  if (all.some((p) => title.includes(p.name.split(' (')[0]!.trim()))) return undefined;
  const picks = all.filter((p) => !skip.includes(p.id));
  const fit = picks.filter(
    (p) =>
      meal.slots.includes(p.slot ?? 'afternoon') &&
      // A meal wants a restaurant; a cafe only when the row says so (모닝·카페).
      (p.category === 'food' || /카페|모닝|디저트/.test(title)) &&
      (!near || p.area === near.area) &&
      placeStatus(p, date).kind !== 'closed',
  );
  if (!near) return fit[0];
  const d = (p: Place) => distanceKm(near, p) ?? Infinity;
  return [...fit].sort((a, b) => d(a) - d(b))[0];
}
