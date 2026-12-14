import { describe, expect, it } from 'vitest';
import {
  addToDay,
  courseWarnings,
  daysUsing,
  moveInDay,
  parseCourse,
  removeFromDay,
  type Course,
} from './course.ts';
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
  sources: [{ label: 's', url: 'https://example.com' }],
  ...extra,
});

describe('editing a course', () => {
  it('adds a place to the end of a day once', () => {
    let c: Course = {};
    c = addToDay(c, '2027-01-12', 'a');
    c = addToDay(c, '2027-01-12', 'b');
    c = addToDay(c, '2027-01-12', 'a');
    expect(c).toEqual({ '2027-01-12': ['a', 'b'] });
  });
  it('removes a place and drops empty days', () => {
    const c = removeFromDay({ '2027-01-12': ['a'], '2027-01-13': ['b'] }, '2027-01-12', 'a');
    expect(c).toEqual({ '2027-01-13': ['b'] });
  });
  it('moves a place up or down, staying in range', () => {
    const c: Course = { d: ['a', 'b', 'c'] };
    expect(moveInDay(c, 'd', 'c', -1).d).toEqual(['a', 'c', 'b']);
    expect(moveInDay(c, 'd', 'a', -1).d).toEqual(['a', 'b', 'c']);
    expect(moveInDay(c, 'd', 'c', 1).d).toEqual(['a', 'b', 'c']);
  });
  it('never mutates its input', () => {
    const c: Course = { d: ['a', 'b'] };
    moveInDay(c, 'd', 'b', -1);
    addToDay(c, 'd', 'z');
    expect(c).toEqual({ d: ['a', 'b'] });
  });
  it('tells which days already use a place', () => {
    expect(daysUsing({ x: ['a'], y: ['a', 'b'], z: ['b'] }, 'a')).toEqual(['x', 'y']);
  });
});

describe('parseCourse', () => {
  it('keeps the chosen hotel, which is not a place (#475)', () => {
    const raw = JSON.stringify({ 'stay:nagoya': ['apa-ekimae', 'booked'], picks: ['x'] });
    expect(parseCourse(raw, new Set(['a']))).toEqual({ 'stay:nagoya': ['apa-ekimae', 'booked'] });
  });

  it('reads saved json and keeps only known place ids', () => {
    const raw = JSON.stringify({ '2027-01-12': ['a', 'ghost'], '2027-01-13': ['ghost'] });
    expect(parseCourse(raw, new Set(['a']))).toEqual({ '2027-01-12': ['a'] });
  });
  it('survives garbage', () => {
    for (const raw of [null, '', 'not json', '[]', '{"d":"a"}', '{"d":[1,null]}'])
      expect(parseCourse(raw, new Set(['a']))).toEqual({});
  });
});

describe('courseWarnings', () => {
  const places = [
    place('open'),
    place('shut', { closedWeekdays: [2] }), // Tuesday
    place('maybe', { checkDates: { '2027-01-12': '확인 필요 이유' } }),
    place('late', { hours: '평일 14:00–24:00' }),
  ];
  const day = '2027-01-12'; // Tuesday
  it('warns about closed and unconfirmed places, nothing for open ones', () => {
    const w = courseWarnings({ [day]: ['open', 'shut', 'maybe'] }, places, day);
    expect(w).toEqual([
      { placeId: 'shut', kind: 'closed', text: '매주 화요일 휴무' },
      { placeId: 'maybe', kind: 'check', text: '확인 필요 이유' },
    ]);
  });
  it('is empty for a day with no course', () => {
    expect(courseWarnings({}, places, day)).toEqual([]);
  });
});

import { moveToDay, moveToIndex } from './course.ts';

describe('moveToIndex (drag and drop)', () => {
  const c = { '2027-01-12': ['a', 'b', 'c', 'd'] };
  it('moves an item to the dropped position', () => {
    expect(moveToIndex(c, '2027-01-12', 'a', 2)['2027-01-12']).toEqual(['b', 'c', 'a', 'd']);
    expect(moveToIndex(c, '2027-01-12', 'd', 0)['2027-01-12']).toEqual(['d', 'a', 'b', 'c']);
  });
  it('clamps and ignores no-ops', () => {
    expect(moveToIndex(c, '2027-01-12', 'a', 99)['2027-01-12']).toEqual(['b', 'c', 'd', 'a']);
    expect(moveToIndex(c, '2027-01-12', 'b', 1)).toBe(c);
    expect(moveToIndex(c, '2027-01-12', 'zz', 1)).toBe(c);
  });
});

describe('moveToDay', () => {
  it('moves a place to the end of another day', () => {
    const c = { '2027-01-12': ['a', 'b'], '2027-01-13': ['x'], picks: ['a'] };
    const next = moveToDay(c, '2027-01-12', '2027-01-13', 'a');
    expect(next['2027-01-12']).toEqual(['b']);
    expect(next['2027-01-13']).toEqual(['x', 'a']);
    expect(next.picks).toEqual(['a']);
  });
  it('drops the empty source day and does not duplicate', () => {
    const c = { '2027-01-12': ['a'], '2027-01-13': ['a'] };
    const next = moveToDay(c, '2027-01-12', '2027-01-13', 'a');
    expect(next['2027-01-12']).toBeUndefined();
    expect(next['2027-01-13']).toEqual(['a']);
  });
});

import { mergeCourse } from './course.ts';

describe('mergeCourse (#483: two screens, nothing overwritten)', () => {
  it('keeps what the other screen changed and lays my own changes on top', () => {
    const base = { '2027-01-12': ['a'], 'stay:nagoya': ['apa'] };
    const server = {
      '2027-01-12': ['a'],
      'stay:nagoya': ['apa', 'booked'],
      'stay:gero': ['fugaku'],
    };
    const mine = { '2027-01-12': ['a', 'b'], 'stay:nagoya': ['apa'] };
    expect(mergeCourse(server, base, mine)).toEqual({
      '2027-01-12': ['a', 'b'],
      'stay:nagoya': ['apa', 'booked'],
      'stay:gero': ['fugaku'],
    });
  });
  it('removes a day I cleared, keeps one the other screen added', () => {
    expect(
      mergeCourse({ '2027-01-12': ['a'], '2027-01-13': ['c'] }, { '2027-01-12': ['a'] }, {}),
    ).toEqual({ '2027-01-13': ['c'] });
  });
  it('merges picks and packing ticks as sets, so both screens keep theirs', () => {
    const base = { picks: ['a', 'b'], packed: ['pack:x'] };
    const server = { picks: ['a', 'b', 'c'], packed: ['pack:x', 'pack:y'] };
    const mine = { picks: ['b', 'd'], packed: ['pack:x'] };
    expect(mergeCourse(server, base, mine)).toEqual({
      picks: ['b', 'd', 'c'],
      packed: ['pack:x', 'pack:y'],
    });
  });
  it('is the server course when I changed nothing', () => {
    const server = { picks: ['z'] };
    expect(mergeCourse(server, { picks: ['a'] }, { picks: ['a'] })).toEqual(server);
  });
});
