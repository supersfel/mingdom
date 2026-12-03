import { describe, expect, it } from 'vitest';
import {
  formatDay,
  mapUrl,
  defaultStop,
  mapEmbedUrl,
  optionsFor,
  sortTrips,
  toLocalDate,
  tripRange,
  tripStatus,
  type Day,
  type PlanItem,
  type Trip,
} from './plan.ts';

const days = [{ date: '2027-01-12' }, { date: '2027-01-13' }, { date: '2027-01-14' }] as Day[];

describe('tripStatus', () => {
  it('counts the days left before the trip', () => {
    expect(tripStatus('2026-12-03', days)).toEqual({ kind: 'before', daysLeft: 40 });
    expect(tripStatus('2027-01-11', days)).toEqual({ kind: 'before', daysLeft: 1 });
  });

  it('knows which day of the trip it is', () => {
    expect(tripStatus('2027-01-12', days)).toEqual({ kind: 'during', dayIndex: 0 });
    expect(tripStatus('2027-01-14', days)).toEqual({ kind: 'during', dayIndex: 2 });
  });

  it('says the trip is over afterwards', () => {
    expect(tripStatus('2027-01-15', days)).toEqual({ kind: 'after' });
  });
});

describe('toLocalDate', () => {
  it('uses the phone calendar day, not UTC', () => {
    expect(toLocalDate(new Date(2027, 0, 12, 0, 30))).toBe('2027-01-12');
    expect(toLocalDate(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });
});

describe('formatDay', () => {
  it('writes the date in Korean with the weekday', () => {
    expect(formatDay('2027-01-12')).toBe('1월 12일 (화)');
    expect(formatDay('2027-01-16')).toBe('1월 16일 (토)');
  });
});

describe('optionsFor', () => {
  const stop = {
    time: '13:30',
    title: '성',
    options: [
      { id: 'a', tags: ['indoor'] },
      { id: 'b', tags: ['walk', 'view'] },
      { id: 'c', tags: ['indoor', 'view'] },
    ],
  } as unknown as PlanItem;

  it('shows every option of the time slot without a filter', () => {
    expect(optionsFor(stop, null).map((o) => o.id)).toEqual(['a', 'b', 'c']);
  });

  it('keeps only the options that fit the situation', () => {
    expect(optionsFor(stop, 'indoor').map((o) => o.id)).toEqual(['a', 'c']);
    expect(optionsFor(stop, 'view').map((o) => o.id)).toEqual(['b', 'c']);
  });

  it('has nothing for a time slot without options', () => {
    expect(optionsFor({ time: '08:00', title: '비행기' }, null)).toEqual([]);
  });
});

describe('defaultStop', () => {
  it('opens the first time slot that has swap options', () => {
    const day = {
      plan: [
        { title: 'a' },
        { title: 'b', options: [{ id: 'x' }] },
        { title: 'c', options: [{ id: 'y' }] },
      ],
    } as unknown as Day;
    expect(defaultStop(day)).toBe(1);
  });

  it('falls back to the first slot', () => {
    expect(defaultStop({ plan: [{ title: 'a' }] } as unknown as Day)).toBe(0);
  });
});

describe('mapEmbedUrl', () => {
  it('embeds a Google map of the place without an API key', () => {
    expect(mapEmbedUrl('Nagoya Castle')).toBe(
      'https://www.google.com/maps?q=Nagoya%20Castle&hl=ko&output=embed',
    );
  });
});

describe('mapUrl', () => {
  it('opens a Google Maps search for the place', () => {
    expect(mapUrl('나고야성')).toBe(
      'https://www.google.com/maps/search/?api=1&query=%EB%82%98%EA%B3%A0%EC%95%BC%EC%84%B1',
    );
  });

  it('encodes spaces and symbols safely', () => {
    expect(mapUrl('Noritake Garden & AEON')).toBe(
      'https://www.google.com/maps/search/?api=1&query=Noritake%20Garden%20%26%20AEON',
    );
  });
});

describe('tripRange', () => {
  it('writes the first and last day', () => {
    expect(tripRange(days)).toBe('1월 12일 (화) ~ 1월 14일 (목)');
  });
});

describe('sortTrips', () => {
  const trip = (id: string, first: string, last: string) =>
    ({ id, days: [{ date: first }, { date: last }] }) as unknown as Trip;
  const past = trip('past', '2026-05-01', '2026-05-03');
  const soon = trip('soon', '2027-01-12', '2027-01-16');
  const later = trip('later', '2027-08-01', '2027-08-05');
  const now = trip('now', '2026-12-01', '2026-12-05');

  it('puts the trip under way first, then upcoming ones nearest first, then past ones', () => {
    expect(sortTrips([past, later, soon, now], '2026-12-03').map((t) => t.id)).toEqual([
      'now',
      'soon',
      'later',
      'past',
    ]);
  });
});
