import { describe, expect, it } from 'vitest';
import { NAGOYA_2027 } from './nagoya-2027.ts';
import { PLACES } from './places-data.ts';
import type { Place } from './places.ts';
import type { Day } from './plan.ts';
import { dayTimeline, isAnchor, recommendedPlaces } from './schedule.ts';
import { scheduleDay } from './timeline.ts';

const place = (id: string, extra: Partial<Place> = {}): Place => ({
  id,
  name: id,
  ja: id,
  area: 'nagoya',
  category: 'sight',
  blurb: '',
  map: id,
  checked: '2026-12-03',
  sources: [],
  stay: 60,
  slot: 'morning',
  ...extra,
});

const day: Day = {
  date: '2027-01-14',
  title: '게로',
  start: '11:00',
  plan: [
    { time: '09:40', title: '특급 히다', kind: 'train' },
    { time: '13:00', title: '료칸 체크인', kind: 'stay' },
    { time: '12:00', title: '추천 산책', kind: 'sight', place: 'b' },
  ],
};

describe('isAnchor', () => {
  it('keeps transport, lodging and booked things; sightseeing ideas are not anchors', () => {
    expect(isAnchor({ time: '1', title: 'x', kind: 'flight' })).toBe(true);
    expect(isAnchor({ time: '1', title: 'x', kind: 'stay' })).toBe(true);
    expect(isAnchor({ time: '1', title: 'x', kind: 'sight', fixed: true })).toBe(true);
    expect(isAnchor({ time: '1', title: 'x', kind: 'sight' })).toBe(false);
    expect(isAnchor({ time: '1', title: 'x', kind: 'food' })).toBe(false);
  });
});

describe('dayTimeline', () => {
  const places = [place('a'), place('b')];
  it('merges fixed things and my picked places in time order', () => {
    const rows = dayTimeline(day, ['a', 'b'], places);
    expect(rows.map((r) => (r.kind === 'anchor' ? r.item.title : r.row.id))).toEqual([
      '특급 히다',
      'a',
      '료칸 체크인',
      'b',
    ]);
  });
  it('moves a place past a fixed thing instead of overlapping it', () => {
    const rows = dayTimeline(day, ['a', 'b'], places);
    const b = rows.find((r) => r.kind === 'place' && r.row.id === 'b');
    // a: 11:00–12:00, b would start 12:20 and run into the 13:00 check-in → after it.
    expect(b?.kind === 'place' && b.row.start).toBeGreaterThanOrEqual(13 * 60 + 30);
  });
  it('leaves out sightseeing ideas that were not picked', () => {
    const rows = dayTimeline(day, [], places);
    expect(rows.map((r) => r.kind)).toEqual(['anchor', 'anchor']);
  });
});

describe('scheduleDay with busy times', () => {
  it('starts after a busy block it would overlap', () => {
    const rows = scheduleDay(['a'], [place('a', { stay: 60 })], '2027-01-14', '09:00', [
      { start: 9 * 60 + 30, end: 10 * 60 },
    ]);
    expect(rows[0]?.start).toBe(10 * 60 + 20);
  });
});

describe('recommendedPlaces', () => {
  it('lists the places my first plan suggested for the day', () => {
    expect(recommendedPlaces(day)).toEqual(['b']);
  });
  it('only points at places that exist, in the real trip', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    const all = NAGOYA_2027.days.flatMap(recommendedPlaces);
    expect(all.length).toBeGreaterThan(3);
    for (const id of all) expect(ids.has(id), id).toBe(true);
  });
  it('gives each day of the real trip a destination area', () => {
    expect(NAGOYA_2027.days.map((d) => d.area ?? 'nagoya')).toEqual([
      'nagoya',
      'shirakawa',
      'gero',
      'nagoya',
      'nagoya',
    ]);
  });
});
