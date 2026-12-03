import { mapUrl } from './plan.ts';

export type PlaceArea = 'nagoya' | 'gero' | 'shirakawa';
export type PlaceSlot = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';
export type PlaceCategory = 'sight' | 'indoor' | 'food' | 'shop' | 'view' | 'onsen' | 'activity';

export interface Source {
  label: string;
  url: string;
}

/** A course candidate. Facts carry sources and a checked date; anything unconfirmed says so. */
export interface Place {
  id: string;
  name: string;
  /** Japanese name, what Google Maps and signs use. */
  ja: string;
  area: PlaceArea;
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
  /** Google Maps search text. */
  map: string;
  /** Only filled from a cited source, never guessed. */
  coord?: { lat: number; lng: number; source: string };
  /** Free-licensed photo (Wikimedia Commons) with the credit its license requires. */
  photo?: {
    src: string;
    w: number;
    h: number;
    credit: string;
    license: string;
    licenseUrl: string;
    page: string;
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
  return `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(`${place.name} 후기`)}`;
}

export const placeMapUrl = (place: Pick<Place, 'map'>) => mapUrl(place.map);

/** A Google Maps route through the places in order (origin → waypoints → destination). Needs no key. */
export function routeUrl(places: readonly Pick<Place, 'map'>[]): string {
  if (!places.length) return '';
  if (places.length === 1) return placeMapUrl(places[0]!);
  const q = new URLSearchParams({
    api: '1',
    origin: places[0]!.map,
    destination: places.at(-1)!.map,
    travelmode: 'transit',
  });
  const middle = places.slice(1, -1).map((p) => p.map);
  if (middle.length) q.set('waypoints', middle.join('|'));
  return `https://www.google.com/maps/dir/?${q}`;
}
