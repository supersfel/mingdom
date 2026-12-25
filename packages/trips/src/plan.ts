import type { Stay, StayNight } from './stays.ts';
import type { TripBooking } from './bookings.ts';
import type { PackItem } from './packing.ts';
import type { PlaceArea } from './places.ts';

/** One stop on a day's main plan. `time` is local Japan time ("HH:MM"), empty when flexible. */
export interface PlanItem {
  time: string;
  title: string;
  note?: string;
  kind?: 'flight' | 'train' | 'bus' | 'stay' | 'food' | 'sight';
  /** Booked and settled. Everything else is still a course candidate. */
  fixed?: boolean;
  /** How long it keeps the day busy when known (a ryokan dinner); default ANCHOR_MINUTES. */
  minutes?: number;
  /** Google Maps search text (English or Japanese names find the right place). */
  map?: string;
  /** Places to switch to around this time, e.g. when the castle visit ends early. */
  options?: SwapOption[];
  /** When to reach for those options, e.g. "나고야성이 일찍 끝나면". */
  optionsWhen?: string;
  /** The candidate place (id in PLACES) this idea is about, so it can be picked in one tap. */
  place?: string;
  /** Where this stop is when it is not the day's area (Nagoya breakfast on the Gero day). */
  area?: 'nagoya' | 'gero' | 'shirakawa';
  /** The booking (TripBooking id) this stop is: its sheet shows the ticket, seat and day-of steps. */
  booking?: string;
  /** What the map is of, in a word ("나고야역"), when the title says something else. */
  mapLabel?: string;
  /** Facts to check on the day, shown first when tapped: 요금, 시간, 타는 법 (with sources in links). */
  facts?: { label: string; text: string }[];
  /** Official pages and guides. */
  links?: { label: string; url: string }[];
  /** Korean words for a Naver blog search ("뮤스카이 타는법"), shown as 블로그 후기. */
  blog?: string;
}

/** Situations to filter swap options by. */
export type Tag = 'indoor' | 'walk' | 'view' | 'food' | 'shop';

export interface SwapOption {
  id: string;
  label: string; // "A", "B", "C"
  title: string;
  /** Short reason to pick it, shown big on the card. */
  pick: string;
  detail: string;
  access?: string;
  /** Google Maps search text. */
  map: string;
  tags: Tag[];
}

export interface Day {
  date: string; // YYYY-MM-DD
  title: string;
  plan: PlanItem[];
  /** Minutes free for sightseeing (default 600). 0 = travel day, nothing planned. */
  minutes?: number;
  /** When sightseeing can start ("HH:MM", default 09:30), e.g. after landing. */
  start?: string;
  /** Where the day goes (default nagoya): picks for that area land on this day. */
  area?: PlaceArea;
}

/** One saved list in the user's Google Maps: `name` and `icon` are what the Maps app shows. */
export interface GoogleList {
  kind: '맛집' | '카페' | '여행지' | '숙소';
  icon: string;
  name: string;
  url: string;
  count: number;
}

export interface Trip {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  days: Day[];
  /** Starter packing list for this trip (#349). */
  packing?: PackItem[];
  /** Where to sleep: night groups and hotel candidates (사용자 2026-12-10). */
  stays?: { nights: StayNight[]; list: Stay[] };
  /**
   * The user's own Google Maps saved lists, one per kind so each can be shown alone (#452, #778).
   * Opened with one tap; private to the user's account: the links show nothing to others.
   */
  googleLists?: GoogleList[];
  /** Already booked and paid, known from the chat (사용자 2026-12-14). */
  bookings?: TripBooking[];
}

export type Status =
  { kind: 'before'; daysLeft: number } | { kind: 'during'; dayIndex: number } | { kind: 'after' };

const DAY_MS = 86_400_000;
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The phone's calendar day as YYYY-MM-DD. */
export function toLocalDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function tripStatus(today: string, days: readonly Pick<Day, 'date'>[]): Status {
  const first = days[0]?.date ?? today;
  const last = days.at(-1)?.date ?? first;
  if (today < first)
    return { kind: 'before', daysLeft: Math.round((toUtc(first) - toUtc(today)) / DAY_MS) };
  if (today > last) return { kind: 'after' };
  const dayIndex = days.findIndex((d) => d.date === today);
  return { kind: 'during', dayIndex: Math.max(0, dayIndex) };
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDay(date: string): string {
  const d = new Date(toUtc(date));
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEKDAYS[d.getUTCDay()]})`;
}

/** The swap options of one time slot, narrowed to a situation. */
export function optionsFor(stop: PlanItem, tag: Tag | null): SwapOption[] {
  const options = stop.options ?? [];
  return tag ? options.filter((o) => o.tags.includes(tag)) : options;
}

/** The time slot to show first: the first one with swap options. */
export function defaultStop(day: Pick<Day, 'plan'>): number {
  return Math.max(
    0,
    day.plan.findIndex((p) => p.options?.length),
  );
}

/**
 * Several places on one Google map inside the app (사용자 2026-12-14: "구글 지도에 핀 찍어서").
 * Keyless directions embed: the first stop is the start, the rest are lettered stops (max 10).
 */
export function mapStopsEmbedUrl(stops: readonly string[]): string {
  const [from, ...rest] = stops.slice(0, 10).map(encodeURIComponent);
  if (!from) return '';
  if (!rest.length) return `https://www.google.com/maps?q=${from}&hl=ko&output=embed`;
  return `https://www.google.com/maps?saddr=${from}&daddr=${rest.join('+to:')}&hl=ko&output=embed`;
}

/** A map to show inside the app (iframe). Keyless embed: the official Embed API needs billing. */
export function mapEmbedUrl(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&hl=ko&output=embed`;
}

/** A Google Maps search link: opens the Maps app on phones, no API key needed. */
export function mapUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Filter chips, in the order of the "실전 선택 요약". */
export const SITUATIONS: { tag: Tag; label: string; hint: string }[] = [
  { tag: 'indoor', label: '추워서 실내로', hint: '추위를 피해 따뜻한 곳' },
  { tag: 'walk', label: '걷기 편한 곳', hint: '천천히 걷기 좋은 곳' },
  { tag: 'view', label: '야경·전망', hint: '뷰를 하나 더 챙기고 싶을 때' },
  { tag: 'food', label: '먹고 쉬기', hint: '간식·식사와 묶기 좋은 곳' },
  { tag: 'shop', label: '쇼핑', hint: '백화점·그릇·기념품' },
];

export const TAG_LABEL: Record<Tag, string> = {
  indoor: '실내',
  walk: '걷기 편함',
  view: '전망',
  food: '먹거리',
  shop: '쇼핑',
};

/** "1월 12일 (화) ~ 1월 16일 (토)" */
export function tripRange(days: readonly Pick<Day, 'date'>[]): string {
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  if (!first || !last) return '';
  return first === last ? formatDay(first) : `${formatDay(first)} ~ ${formatDay(last)}`;
}

/** Under way first, then upcoming (nearest first), then past (latest first). */
export function sortTrips<T extends Pick<Trip, 'days'>>(trips: readonly T[], today: string): T[] {
  const rank = (t: T) => {
    const s = tripStatus(today, t.days);
    return s.kind === 'during' ? 0 : s.kind === 'before' ? 1 : 2;
  };
  const first = (t: T) => t.days[0]?.date ?? '';
  return [...trips].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    return rank(a) === 2 ? first(b).localeCompare(first(a)) : first(a).localeCompare(first(b));
  });
}
