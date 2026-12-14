/**
 * Where the travel screen is, kept in the address (#projects/travel/<trip>/<view>/<day>), so a
 * refresh or reopening the app lands on the same trip, view and day (#347).
 */
/** Leaf screens. 일정 = plan; 후보 = places · stay · near; 기록 = booking · spend · notes · pack. */
export type TripViewName =
  'plan' | 'places' | 'stay' | 'near' | 'booking' | 'spend' | 'notes' | 'pack';
export interface TripSpot {
  id: string;
  view: TripViewName;
  /** 0-based; written 1-based so the address reads "3일". */
  day: number;
}

const BASE = '#projects/travel';
const VIEWS: readonly TripViewName[] = [
  'plan',
  'places',
  'stay',
  'near',
  'booking',
  'spend',
  'notes',
  'pack',
];
const SAFE_ID = /^[a-z0-9-]{1,40}$/;

export function tripAddress(spot: TripSpot | null): string {
  if (!spot) return BASE;
  return `${BASE}/${spot.id}/${spot.view}/${spot.day + 1}`;
}

export function tripFromAddress(
  hash: string,
): (Omit<TripSpot, 'day'> & { day: number | null }) | null {
  const [tab, project, id, view, day] = hash.replace(/^#/, '').split('/');
  if (tab !== 'projects' || project !== 'travel' || !id || !SAFE_ID.test(id)) return null;
  const n = Number(day);
  return {
    id,
    view: VIEWS.includes(view as TripViewName) ? (view as TripViewName) : 'plan',
    day: Number.isInteger(n) && n >= 1 && n <= 60 ? n - 1 : null,
  };
}

/** Rewrites the address without adding a back-button step. */
export function showTripAddress(spot: TripSpot | null): void {
  if (!window.location.hash.startsWith(BASE)) return;
  const next = tripAddress(spot);
  if (window.location.hash !== next) window.history.replaceState(window.history.state, '', next);
}
