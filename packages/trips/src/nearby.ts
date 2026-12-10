import { placeStatus, type Place } from './places.ts';
import { rangesOn, travelLeg, type TravelMode } from './timeline.ts';

/** Open now (until when), opening later today (from when), or null when the hours are unknown. */
export type OpenState = { now: true; until: number } | { now: false; from: number } | null;

export interface Nearby {
  place: Place;
  minutes: number;
  mode: TravelMode;
  open: OpenState;
}

/** How long it may take to open and still be worth listing (minutes). */
const SOON = 90;

/**
 * Places worth going to from where I am right now (사용자 2026-12-10 "여행은 어떻게 될지 모르니"):
 * with a position, not closed today, open now or opening soon, nearest first.
 */
export function nearby(
  places: readonly Place[],
  here: { lat: number; lng: number },
  date: string,
  now: number,
  limit = 12,
): Nearby[] {
  const me = { coord: { ...here, source: 'here' } } as Place;
  const out: Nearby[] = [];
  for (const place of places) {
    if (!place.coord) continue;
    if (placeStatus(place, date).kind === 'closed') continue;
    const ranges = rangesOn(place.hours, date);
    let open: OpenState = null;
    if (ranges.length) {
      const current = ranges.find((r) => r.open <= now && now < r.close);
      const next = ranges.find((r) => r.open > now);
      if (current) open = { now: true, until: current.close };
      else if (next && next.open - now <= SOON) open = { now: false, from: next.open };
      else continue;
    }
    const leg = travelLeg(me, place);
    out.push({ place, minutes: leg.minutes, mode: leg.mode, open });
  }
  return out
    .sort((a, b) => a.minutes - b.minutes || (a.place.rank?.n ?? 999) - (b.place.rank?.n ?? 999))
    .slice(0, limit);
}

/** Straight-line km from here to the nearest place with a position (to tell "not in Japan yet"). */
export function nearestKm(places: readonly Place[], here: { lat: number; lng: number }): number {
  let best = Infinity;
  for (const p of places) {
    if (!p.coord) continue;
    const dLat = (p.coord.lat - here.lat) * 111;
    const dLng = (p.coord.lng - here.lng) * 111 * Math.cos((here.lat * Math.PI) / 180);
    best = Math.min(best, Math.hypot(dLat, dLng));
  }
  return best;
}
