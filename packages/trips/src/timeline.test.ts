import { describe, expect, it } from 'vitest';
import { hoursOn, scheduleDay, timeText } from './timeline.ts';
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
