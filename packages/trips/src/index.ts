import { NAGOYA_2027 } from './nagoya-2027.ts';
import type { Trip } from './plan.ts';

export * from './course.ts';
export * from './meal.ts';
export * from './nearby.ts';
export * from './packing.ts';
export * from './phrases.ts';
export * from './pins.ts';
export * from './places.ts';
export { PLACES } from './places-data.ts';
export * from './plan.ts';
export * from './schedule.ts';
export * from './share.ts';
export * from './spend.ts';
export * from './stays.ts';
export * from './timeline.ts';
export * from './weather.ts';

/** Every trip, shown in the hq "여행" tab. Add a new trip file and list it here. */
export const TRIPS: Trip[] = [NAGOYA_2027];
export * from './stay-reach.ts';
export * from './booking.ts';
export * from './bookings.ts';
export * from './booking-chips.ts';
export * from './payments.ts';
export * from './prepaid.ts';
export * from './hours-short.ts';
export * from './notes.ts';
export * from './kml.ts';
export * from './outings.ts';
