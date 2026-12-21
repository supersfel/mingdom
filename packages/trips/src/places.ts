import { mapUrl } from './plan.ts';

export type PlaceArea = 'nagoya' | 'gero' | 'shirakawa';
export type PlaceSlot = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';
export type PlaceCategory =
  'sight' | 'indoor' | 'food' | 'cafe' | 'shop' | 'view' | 'onsen' | 'activity';
/** How much walking it takes, my estimate for going with mom (사용자 2026-12-11 "엄마 나이도 있으셔"). */
export type WalkLoad = 'easy' | 'some' | 'much';

export interface Source {
  label: string;
  url: string;
}

/** What visitors say, paraphrased from review pages (#162): good points and things to watch. */
export interface PlaceReviews {
  good: string[];
  watch?: string[];
  sources: Source[];
  /** YYYY-MM-DD the review pages were read. */
  checked: string;
}

/**
 * 유튜브픽 (#564): a shop a YouTuber went to on video, with what they said there, paraphrased in
 * my words (never their whole lines), and the moment in the video.
 */
export interface YoutubePick {
  channel: string;
  /** The video's title, so the link says what it opens. */
  video: string;
  videoId: string;
  /** Seconds into the video where the shop shows up. */
  at: number;
  said: string[];
  /** Set when they planned it but did not get in. */
  missed?: string;
  /** YYYY-MM-DD the video was watched. */
  checked: string;
}

/** The video at the moment the shop shows up. */
export function youtubeUrl(pick: Pick<YoutubePick, 'videoId' | 'at'>): string {
  return `https://youtu.be/${pick.videoId}?t=${pick.at}`;
}

/** A course candidate. Facts carry sources and a checked date; anything unconfirmed says so. */
export interface Place {
  id: string;
  name: string;
  /** Japanese name, what Google Maps and signs use. */
  ja: string;
  area: PlaceArea;
  /** Neighborhood inside the area (나고야역, 사카에, 오스…), for choosing where to eat (#401). */
  near?: string;
  category: PlaceCategory;
  blurb: string;
  /** Rough minutes to spend there (an estimate, not an official figure). Default 90. */
  stay?: number;
  /** When in the day it fits best (an estimate). Default afternoon. */
  slot?: PlaceSlot;
  /** Opening hours as published, e.g. "평일 14:00–24:00 · 주말·공휴일 10:00–22:00". Missing = not confirmed yet. */
  hours?: string;
  price?: string;
  /** Weekly closed days, 0=Sun … 6=Sat. */
  closedWeekdays?: number[];
  /** Trip dates (YYYY-MM-DD) the place is closed, with the reason. */
  closedDates?: Record<string, string>;
  /** Trip dates where closure could not be confirmed. */
  checkDates?: Record<string, string>;
  /** Anything that differs between sources or needs a phone call. */
  note?: string;
  /** How to get there (nearest station, walk), as one of `sources` states it (#176). */
  access?: { text: string; source: string };
  /** Google Maps search text. */
  map: string;
  /** Only filled from a cited source (Wikipedia, Wikidata or OpenStreetMap), never guessed. */
  coord?: { lat: number; lng: number; source: string };
  /**
   * My recommendation for this trip (1 = best), with the one-line reason. An opinion, shown as
   * "추천", not a fact from a source (`places-rank.ts`, 사용자 2026-12-10 "추천순위").
   */
  rank?: { n: number; why: string };
  /** Walking load, my estimate (`places-walk.ts`), not a sourced fact. */
  walk?: WalkLoad;
  /** 유튜브픽 (`places-youtube.ts`): a YouTuber went here on video. */
  youtube?: YoutubePick;
  /** Visitor review summary (`places-reviews.ts`), paraphrased with sources. */
  reviews?: PlaceReviews;
  /** Free-licensed photo (Wikimedia Commons) with the credit its license requires. */
  photo?: {
    src: string;
    w: number;
    h: number;
    credit: string;
    license: string;
    licenseUrl: string;
    page: string;
    /** Set when the photo is not of this place itself: "대표 음식 · 히쓰마부시", "같은 체인 다른 지점". */
    subject?: string;
  };
  sources: Source[];
  /** YYYY-MM-DD the facts were last checked. */
  checked: string;
}

export type PlaceStatus =
  { kind: 'open' } | { kind: 'closed'; why: string } | { kind: 'check'; why: string };

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function placeStatus(place: Place, date: string): PlaceStatus {
  const listed = place.closedDates?.[date];
  if (listed) return { kind: 'closed', why: listed };
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (place.closedWeekdays?.includes(weekday))
    return { kind: 'closed', why: `매주 ${WEEKDAYS[weekday]}요일 휴무` };
  const unsure = place.checkDates?.[date];
  if (unsure) return { kind: 'check', why: unsure };
  return { kind: 'open' };
}

/** Naver blog search for real visit reviews (Korean travellers). */
export function reviewUrl(place: Pick<Place, 'name'>): string {
  return blogUrl(`${place.name} 후기`);
}

/** Naver blog search for any words. */
export const blogUrl = (words: string) =>
  `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(words)}`;

export const placeMapUrl = (place: Pick<Place, 'map'>) => mapUrl(place.map);

/** A Google Maps route through the places in order (origin → waypoints → destination). Needs no key. */
export function routeUrl(
  places: readonly Pick<Place, 'map'>[],
  mode: 'transit' | 'walking' = 'transit',
): string {
  if (!places.length) return '';
  if (places.length === 1) return placeMapUrl(places[0]!);
  const middle = places.slice(1, -1).map((p) => p.map);
  const q = new URLSearchParams({
    api: '1',
    origin: places[0]!.map,
    destination: places.at(-1)!.map,
    // Google Maps has no multi-stop transit directions: with waypoints it drops stops or finds no
    // route (#696). Walking keeps every stop, in order, as a day overview; each leg's own link
    // still opens transit.
    travelmode: middle.length ? 'walking' : mode,
  });
  if (middle.length) q.set('waypoints', middle.join('|'));
  return `https://www.google.com/maps/dir/?${q}`;
}

/** Softer groups (사용자 2026-12-11: "분류가 너무 하드하고 관광 위주"): how you'd spend the time. */
const GROUPS: { key: string; label: string; has: (c: PlaceCategory) => boolean }[] = [
  { key: 'cafe', label: '☕ 쉬어가기 (카페·족욕)', has: (c) => c === 'cafe' },
  { key: 'shop', label: '🛍️ 쇼핑 (백화점·돈키호테·상점가)', has: (c) => c === 'shop' },
  { key: 'food', label: '🍜 맛집', has: (c) => c === 'food' },
  { key: 'sight', label: '🏯 구경하기', has: (c) => c === 'sight' || c === 'view' },
  {
    key: 'indoor',
    label: '🏛️ 실내 구경 (박물관·체험)',
    has: (c) => c === 'indoor' || c === 'activity',
  },
  { key: 'onsen', label: '♨️ 온천', has: (c) => c === 'onsen' },
];

export const WALK_LABEL: Record<WalkLoad, string> = {
  easy: '걷기 적음',
  some: '걷기 보통',
  much: '많이 걸어요',
};

/** Candidates by kind for scanning: fixed order, my places last, places closed that day sink. */
export function groupPlaces(
  places: readonly Place[],
  date: string,
): { key: string; label: string; places: Place[] }[] {
  const rank = (p: Place) => (placeStatus(p, date).kind === 'closed' ? 1 : 0);
  return [...GROUPS, { key: 'mine', label: '📌 내가 추가한 곳', has: () => false }]
    .map(({ key, label, has }) => ({
      key,
      label,
      places: places
        .filter((p) =>
          key === 'mine' ? p.id.startsWith('u:') : !p.id.startsWith('u:') && has(p.category),
        )
        .map((p, i) => ({ p, i }))
        // Open first, then my recommendation order, then as listed.
        .sort(
          (a, b) =>
            rank(a.p) - rank(b.p) || (a.p.rank?.n ?? 999) - (b.p.rank?.n ?? 999) || a.i - b.i,
        )
        .map(({ p }) => p),
    }))
    .filter((g) => g.places.length > 0);
}

/** The recommended places in order (1 = best), the top `limit`. */
export function topPicks(places: readonly Place[], limit = 10): Place[] {
  return places
    .filter((p) => p.rank)
    .sort((a, b) => a.rank!.n - b.rank!.n)
    .slice(0, limit);
}

/**
 * Which of the trip's days a place is closed (사용자 2026-12-14: 후보에는 날짜 고르기 없이): "1/13 휴관"
 * on the row instead of a day picker above the list.
 */
export function closedDays(place: Place, dates: readonly string[]): string[] {
  return dates.filter((d) => placeStatus(place, d).kind === 'closed');
}

/** "1/13·1/14 휴관", "여행 내내 휴관", or '' when open every day. */
export function closedText(place: Place, dates: readonly string[]): string {
  const off = closedDays(place, dates);
  if (!off.length) return '';
  if (off.length === dates.length) return '여행 내내 휴관';
  return `${off.map((d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`).join('·')} 휴관`;
}
