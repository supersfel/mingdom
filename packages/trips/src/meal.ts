import type { Place } from './places.ts';
import { hoursText, travelMinutes } from './timeline.ts';

export interface MealFacts {
  /** Shop name without the dish in brackets. */
  short: string;
  /** What it is known for, from the bracket in the name. */
  dish: string | null;
  near: string | null;
  /** That day's opening range, e.g. "11:00–14:30"; null when not published. */
  hours: string | null;
  /** The first price listed, without the tax note. */
  price: string | null;
  /** The next stop of the day and the rough minutes to it. */
  next: { name: string; minutes: number } | null;
}

/** What a restaurant card under a meal shows (#401): enough to choose at a glance. */
export function mealFacts(place: Place, date: string, nextStop?: Place): MealFacts {
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(place.name);
  const price = place.price
    ?.split(' · ')[0]
    ?.replace(/\s*\([^)]*\)\s*$/, '')
    .trim();
  return {
    short: m ? m[1]! : place.name,
    dish: m ? m[2]! : null,
    near: place.near ?? null,
    hours: hoursText(place.hours, date),
    price: price || null,
    next: nextStop
      ? { name: nextStop.name.split(' (')[0]!, minutes: travelMinutes(place, nextStop) }
      : null,
  };
}
