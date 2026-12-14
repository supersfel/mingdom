import type { Place } from './places.ts';
import { travelLeg } from './timeline.ts';

/** How handy a hotel is for the places I picked (숙소 비교). Straight-line estimates, not routes. */
export interface StayReach {
  /** Average one-way minutes to the picked places with a pin. */
  avg: number;
  /** Picked places 15 minutes or less away. */
  within15: number;
  /** How many picked places were counted (the rest have no pin). */
  counted: number;
  /** Closest first. */
  nearest: { place: Place; minutes: number }[];
}

export function stayReach(
  stay: { coord?: { lat: number; lng: number } },
  picked: readonly Place[],
): StayReach | null {
  if (!stay.coord) return null;
  const from = { coord: stay.coord } as Place;
  const legs = picked
    .filter((p) => p.coord)
    .map((place) => ({ place, minutes: travelLeg(from, place).minutes }))
    .sort((a, b) => a.minutes - b.minutes);
  if (!legs.length) return null;
  const avg = Math.round(legs.reduce((sum, l) => sum + l.minutes, 0) / legs.length);
  return {
    avg,
    within15: legs.filter((l) => l.minutes <= 15).length,
    counted: legs.length,
    nearest: legs,
  };
}
