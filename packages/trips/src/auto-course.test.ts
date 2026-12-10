import { describe, expect, it } from 'vitest';
import {
  autoCourse,
  autoPlace,
  moveToDay,
  pickPlace,
  picksOf,
  setTheme,
  themeOf,
  tidyDay,
  togglePick,
  unpickPlace,
  unplaced,
  type DayBudget,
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
  sources: [],
  ...extra,
});

// 1/12 Tue arrival afternoon, 1/13 Wed, 1/14 Thu full days, 1/16 departure morning (no time).
const days: DayBudget[] = [
  { date: '2027-01-12', minutes: 300 },
  { date: '2027-01-13', minutes: 600 },
  { date: '2027-01-14', minutes: 600 },
  { date: '2027-01-16', minutes: 0 },
];

describe('picks and themes', () => {
  it('toggles a pick and keeps them out of the day lists', () => {
    let c = togglePick({}, 'a');
    c = togglePick(c, 'b');
    expect(picksOf(c)).toEqual(['a', 'b']);
    expect(picksOf(togglePick(c, 'a'))).toEqual(['b']);
  });
  it('defaults every day to Nagoya and remembers a chosen theme', () => {
    expect(themeOf({}, '2027-01-13')).toBe('nagoya');
    const c = setTheme({}, '2027-01-14', 'gero');
    expect(themeOf(c, '2027-01-14')).toBe('gero');
    expect(themeOf(c, '2027-01-13')).toBe('nagoya');
  });
});

describe('autoPlace', () => {
  it('puts a pick on the day with the most free time, skipping closed days', () => {
    const closedTue = place('rail', { closedWeekdays: [2], stay: 120 });
    const out = autoPlace({}, closedTue, days, [closedTue]);
    expect(out.course['2027-01-13']).toEqual(['rail']);
    expect(out.reason).toBeNull();
  });
  it('spreads picks over days instead of piling on one', () => {
    const a = place('a', { stay: 200 });
    const b = place('b', { stay: 200 });
    let c = autoPlace({}, a, days, [a, b]).course;
    c = autoPlace(c, b, days, [a, b]).course;
    expect(c['2027-01-12']).toEqual(['a']);
    expect(c['2027-01-13']).toEqual(['b']);
  });
  it('orders a day by time of day: morning, lunch, afternoon, evening, night', () => {
    const night = place('night', { slot: 'night', stay: 60 });
    const lunch = place('lunch', { slot: 'midday', stay: 60 });
    const morning = place('morning', { slot: 'morning', stay: 60 });
    const all = [night, lunch, morning];
    const only13: DayBudget[] = [{ date: '2027-01-13', minutes: 600 }];
    let c = {};
    for (const p of all) c = autoPlace(c, p, only13, all).course;
    expect(c).toMatchObject({ '2027-01-13': ['morning', 'lunch', 'night'] });
  });
  it('sends a Shirakawa pick to the day themed Shirakawa and says why when there is none', () => {
    const s = place('shira', { area: 'shirakawa', stay: 480 });
    const none = autoPlace({}, s, days, [s]);
    expect(none.reason).toContain('시라카와고');
    expect(none.course['2027-01-13']).toBeUndefined();
    const themed = setTheme({}, '2027-01-14', 'shirakawa');
    expect(autoPlace(themed, s, days, [s]).course['2027-01-14']).toEqual(['shira']);
  });
  it('explains closure and lack of time', () => {
    const shut = place('shut', { closedWeekdays: [2, 3, 4] });
    expect(autoPlace({}, shut, days, [shut]).reason).toContain('휴관');
    const huge = place('huge', { stay: 900 });
    expect(autoPlace({}, huge, days, [huge]).reason).toContain('시간');
  });
  it('never uses a day with no time budget', () => {
    const p = place('p', { stay: 30 });
    const only16: DayBudget[] = [{ date: '2027-01-16', minutes: 0 }];
    expect(autoPlace({}, p, only16, [p]).course['2027-01-16']).toBeUndefined();
  });
});

describe('autoCourse (rebuild from picks)', () => {
  it('rebuilds every day from the picks and lists what did not fit', () => {
    const a = place('a', { stay: 100 });
    const b = place('b', { stay: 100, closedWeekdays: [2, 3, 4] });
    const picked = togglePick(togglePick({}, 'a'), 'b');
    const out = autoCourse(picked, days, [a, b]);
    expect(Object.values(out.course).flat()).toEqual(expect.arrayContaining(['a']));
    expect(out.left).toEqual([{ id: 'b', why: expect.stringContaining('휴관') }]);
    expect(picksOf(out.course)).toEqual(['a', 'b']);
  });
  it('keeps themes and drops old day lists', () => {
    const a = place('a', { stay: 100 });
    const start = { ...setTheme(togglePick({}, 'a'), '2027-01-14', 'gero'), '2027-01-12': ['old'] };
    const out = autoCourse(start, days, [a]);
    expect(out.course['2027-01-12']).toEqual(['a']);
    expect(themeOf(out.course, '2027-01-14')).toBe('gero');
  });
});

describe('pickPlace / unpickPlace / unplaced', () => {
  const a = place('a', { stay: 100 });
  const s = place('s', { area: 'shirakawa', stay: 300 });
  it('♥ remembers the pick and places it; un-♥ removes it everywhere', () => {
    const picked = pickPlace({}, a, days, [a]);
    expect(picksOf(picked.course)).toEqual(['a']);
    expect(picked.course['2027-01-12']).toEqual(['a']);
    expect(unpickPlace(picked.course, 'a')).toEqual({});
  });
  it('keeps a pick that has no day and lists it with the reason', () => {
    const picked = pickPlace({}, s, days, [s]);
    expect(picksOf(picked.course)).toEqual(['s']);
    expect(picked.reason).toContain('시라카와고');
    expect(unplaced(picked.course, days, [s])).toEqual([
      { id: 's', why: expect.stringContaining('시라카와고') },
    ]);
  });
  it('lists nothing once every pick is on a day', () => {
    const c = pickPlace({}, a, days, [a]).course;
    expect(unplaced(c, days, [a])).toEqual([]);
  });
});

describe('places go where the walk is shortest (사용자 2026-12-10)', () => {
  const at = (id: string, lat: number, extra: Partial<Place> = {}) =>
    place(id, { coord: { lat, lng: 136.9, source: 't' }, stay: 60, ...extra });
  const one: DayBudget[] = [{ date: '2027-01-13', minutes: 600 }];
  it('slots a new pick between the two places it sits between, not at the end', () => {
    const north = at('north', 35.2);
    const south = at('south', 35.1);
    const middle = at('middle', 35.15);
    const all = [north, south, middle];
    const c = autoPlace({ '2027-01-13': ['north', 'south'] }, middle, one, all).course;
    expect(c['2027-01-13']).toEqual(['north', 'middle', 'south']);
  });
  it('still keeps slot order (an evening place after an afternoon one)', () => {
    const lunch = at('lunch', 35.1, { slot: 'midday' });
    const night = at('night', 35.1, { slot: 'night' });
    const far = at('far', 35.3, { slot: 'afternoon' });
    const c = autoPlace({ '2027-01-13': ['lunch', 'night'] }, far, one, [lunch, night, far]).course;
    expect(c['2027-01-13']).toEqual(['lunch', 'far', 'night']);
  });
  it('moving to another day lands between the nearest places there too', () => {
    const north = at('north', 35.2);
    const south = at('south', 35.1);
    const middle = at('middle', 35.15);
    const c = moveToDay(
      { '2027-01-12': ['middle'], '2027-01-13': ['north', 'south'] },
      '2027-01-12',
      '2027-01-13',
      'middle',
      [north, south, middle],
    );
    expect(c['2027-01-13']).toEqual(['north', 'middle', 'south']);
    expect(c['2027-01-12'] ?? []).toEqual([]);
  });
  it('tidyDay orders each slot by the nearest next place', () => {
    const a = at('a', 35.1);
    const b = at('b', 35.3);
    const c2 = at('c', 35.12);
    const out = tidyDay({ '2027-01-13': ['a', 'b', 'c'] }, '2027-01-13', [a, b, c2]);
    expect(out['2027-01-13']).toEqual(['a', 'c', 'b']);
  });
});
