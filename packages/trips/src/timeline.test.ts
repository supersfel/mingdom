import { describe, expect, it } from 'vitest';
import { hoursOn, hoursText, scheduleDay, timeText, travelLeg } from './timeline.ts';
import type { Place } from './places.ts';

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
  ...extra,
});

describe('timeText', () => {
  it('formats minutes as HH:MM', () => {
    expect(timeText(0)).toBe('00:00');
    expect(timeText(9 * 60 + 5)).toBe('09:05');
    expect(timeText(24 * 60)).toBe('24:00');
  });
});

describe('hoursOn', () => {
  it('reads the first range for a plain hours text', () => {
    expect(hoursOn('9:30–17:30 (입관 17:00까지)', '2027-01-13')).toEqual({
      open: 570,
      close: 1050,
    });
  });
  it('uses weekday vs weekend ranges', () => {
    const text = '평일 14:00–24:00 · 주말·공휴일 10:00–22:00';
    expect(hoursOn(text, '2027-01-13')).toEqual({ open: 840, close: 1440 }); // Wed
    expect(hoursOn(text, '2027-01-16')).toEqual({ open: 600, close: 1320 }); // Sat
  });
  it('reads split weekday hours (lunch, dinner) and the weekend part after 주말 (#401)', () => {
    const text = '평일 11:00–14:30 · 16:30–20:30 (L.O.) · 주말 11:00–20:30 (L.O.)';
    expect(hoursOn(text, '2027-01-12')).toEqual({ open: 660, close: 1230 }); // Tue
    expect(hoursOn(text, '2027-01-16')).toEqual({ open: 660, close: 1230 }); // Sat, not the weekday dinner
    expect(hoursText(text, '2027-01-12')).toBe('11:00–14:30 · 16:30–20:30');
    expect(hoursText(text, '2027-01-16')).toBe('11:00–20:30');
    expect(hoursText('점심 11:00–14:00 (L.O.) · 저녁 17:00–20:00 (L.O.)', '2027-01-14')).toBe(
      '11:00–14:00 · 17:00–20:00',
    );
    expect(hoursText(undefined, '2027-01-14')).toBeNull();
    const yamachan = '평일 16:00–23:15 · 토 15:00–0:15 · 일·공휴일 15:00–23:15';
    expect(hoursText(yamachan, '2027-01-12')).toBe('16:00–23:15'); // Tue
    expect(hoursText(yamachan, '2027-01-16')).toBe('15:00–00:15'); // Sat
    expect(hoursText(yamachan, '2027-01-17')).toBe('15:00–23:15'); // Sun
  });
  it('returns null when there is no clock range', () => {
    expect(hoursOn('가게마다 다름', '2027-01-13')).toBeNull();
    expect(hoursOn(undefined, '2027-01-13')).toBeNull();
  });
});

describe('scheduleDay', () => {
  const date = '2027-01-13';
  it('lines places up from the start with a gap for getting around', () => {
    const a = place('a', { stay: 60, slot: 'morning' });
    const b = place('b', { stay: 90, slot: 'morning' });
    const rows = scheduleDay(['a', 'b'], [a, b], date, '09:30');
    expect(rows.map((r) => [r.id, timeText(r.start), timeText(r.end)])).toEqual([
      ['a', '09:30', '10:30'],
      ['b', '10:50', '12:20'],
    ]);
  });
  it('waits for the time of day: lunch not before 11:30, night not before 19:00', () => {
    const lunch = place('lunch', { stay: 60, slot: 'midday' });
    const night = place('night', { stay: 60, slot: 'night' });
    const rows = scheduleDay(['lunch', 'night'], [lunch, night], date, '09:30');
    expect(timeText(rows[0]!.start)).toBe('11:30');
    expect(timeText(rows[1]!.start)).toBe('19:00');
  });
  it('waits for opening time and warns when it would run past closing', () => {
    const late = place('late', { stay: 120, slot: 'morning', hours: '14:00–16:00' });
    const [row] = scheduleDay(['late'], [late], date, '09:30');
    expect(timeText(row!.start)).toBe('14:00');
    const tight = place('tight', { stay: 150, slot: 'afternoon', hours: '9:00–15:00' });
    const [t] = scheduleDay(['tight'], [tight], date, '13:00');
    expect(t!.warn).toContain('15:00');
  });
  it('skips ids it does not know', () => {
    expect(scheduleDay(['ghost'], [], date, '09:30')).toEqual([]);
  });
});

import { travelMinutes } from './timeline.ts';

describe('travelMinutes', () => {
  const at = (lat: number, lng: number) => ({ lat, lng, source: 'x' });
  it('is a flat 20 minutes when either place has no known position', () => {
    expect(travelMinutes(place('a'), place('b'))).toBe(20);
  });
  it('grows with distance, rounded to 5 minutes, between 10 and 60', () => {
    const castle = place('a', { coord: at(35.1856, 136.8992) });
    const near = place('b', { coord: at(35.1856, 136.9042) }); // ~0.45 km
    const far = place('c', { coord: at(35.0, 136.85) }); // ~21 km
    expect(travelMinutes(castle, near)).toBe(10);
    expect(travelMinutes(castle, far)).toBe(60);
    const mid = place('d', { coord: at(35.1585, 136.9066) }); // ~3 km
    expect(travelMinutes(castle, mid)).toBe(25);
  });
  it('is used between places in the timetable and shown on the row', () => {
    const a = place('a', { stay: 60, slot: 'morning', coord: at(35.1856, 136.8992) });
    const b = place('b', { stay: 60, slot: 'morning', coord: at(35.1585, 136.9066) });
    const rows = scheduleDay(['a', 'b'], [a, b], '2027-01-13', '09:00');
    expect(rows[1]).toMatchObject({ start: 10 * 60 + 25, travel: 25 });
    expect(rows[0]?.travel).toBeUndefined();
  });
});

describe('travelLeg: walk when close, subway when far (사용자 2026-12-10 "이동거리 잘 정해주고")', () => {
  const at = (id: string, lat: number, lng: number) =>
    ({ id, name: id, coord: { lat, lng, source: 'test' } }) as unknown as Place;
  it('walks under about 1 km and says so', () => {
    // ~0.5 km apart
    const leg = travelLeg(at('a', 35.17, 136.9), at('b', 35.1745, 136.9));
    expect(leg.mode).toBe('walk');
    expect(leg.minutes).toBeGreaterThanOrEqual(5);
    expect(leg.minutes).toBeLessThanOrEqual(12);
  });
  it('takes the subway when far, with the old estimate', () => {
    const leg = travelLeg(at('a', 35.17, 136.9), at('b', 35.12, 136.9));
    expect(leg.mode).toBe('transit');
    expect(leg.minutes).toBe(travelMinutes(at('a', 35.17, 136.9), at('b', 35.12, 136.9)));
  });
  it('is unknown without positions', () => {
    expect(travelLeg({ id: 'x' } as Place, { id: 'y' } as Place).mode).toBe('unknown');
  });
});
