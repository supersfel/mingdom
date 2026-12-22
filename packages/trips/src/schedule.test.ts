import { describe, expect, it } from 'vitest';
import { NAGOYA_2027 } from './nagoya-2027.ts';
import { PLACES } from './places-data.ts';
import type { Place } from './places.ts';
import type { Day } from './plan.ts';
import { dayTimeline, isAnchor, mealIdeas, recommendedPlaces } from './schedule.ts';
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
    expect(isAnchor({ time: '1', title: 'x', kind: 'sight', place: 'p' })).toBe(false);
    expect(isAnchor({ time: '1', title: 'x', kind: 'food', place: 'p' })).toBe(false);
  });
});

describe('plan items without a place (#373)', () => {
  it('keeps lunch and check-in in the day instead of dropping them', () => {
    expect(isAnchor({ time: '12:00', title: '숙소에 짐 맡기고 점심', kind: 'food' })).toBe(true);
    expect(
      isAnchor({ time: '13:30', title: '나고야성', kind: 'sight', place: 'nagoya-castle' }),
    ).toBe(false);
    const day1 = dayTimeline(NAGOYA_2027.days[0]!, [], PLACES);
    expect(day1.some((e) => e.kind === 'anchor' && e.item.title.includes('점심'))).toBe(true);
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
  it('does not add a picked place again when a booked line of the day already goes there (#682)', () => {
    // 1/13: the bus tour visits Shirakawa-go at 14:30; picking the village put it again at 19:50–23:50.
    const tourDay = NAGOYA_2027.days.find((d) => d.date === '2027-01-13')!;
    const rows = dayTimeline(tourDay, ['shirakawago'], PLACES);
    expect(rows.filter((r) => r.kind === 'place')).toEqual([]);
    expect(rows.some((r) => r.kind === 'anchor' && r.item.place === 'shirakawago')).toBe(true);
  });
  it('still adds other picked places on that day', () => {
    const withPlace: Day = {
      ...day,
      plan: [
        ...day.plan,
        { time: '15:00', title: '투어 · a', kind: 'bus', fixed: true, place: 'a' },
      ],
    };
    const rows = dayTimeline(withPlace, ['a', 'b'], places);
    expect(rows.flatMap((r) => (r.kind === 'place' ? [r.row.id] : []))).toEqual(['b']);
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

import { fillersFor, freeGaps } from './schedule.ts';

describe('freeGaps', () => {
  it('finds stretches of 90+ minutes between things in the day', () => {
    const places = [
      place('a', { stay: 60, slot: 'morning' }),
      place('b', { stay: 60, slot: 'evening' }),
    ];
    const plain: Day = { date: '2027-01-13', title: 'x', start: '09:00', plan: [] };
    const rows = dayTimeline(plain, ['a', 'b'], places);
    // a 09:00–10:00, b 17:00–18:00 → free 10:00–17:00 after the first row
    expect(freeGaps(rows)).toEqual([{ after: 0, start: 10 * 60, end: 17 * 60 }]);
  });
  it('counts how long a stop really takes (a 90-minute ryokan dinner is not free time) (#487)', () => {
    const day: Day = {
      date: '2027-01-14',
      title: 'x',
      plan: [
        { time: '17:30', title: '료칸 저녁', kind: 'food', minutes: 90 },
        { time: '20:30', title: '온천', kind: 'sight', minutes: 60 },
      ],
    };
    const rows = dayTimeline(day, [], []);
    expect(freeGaps(rows)).toEqual([{ after: 0, start: 19 * 60, end: 20 * 60 + 30 }]);
  });
  it('never counts time before sightseeing starts (on the plane, getting to town)', () => {
    const arrival: Day = {
      date: '2027-01-12',
      title: 'x',
      start: '13:00',
      plan: [
        { time: '08:00', title: '비행기', kind: 'flight' },
        { time: '10:00', title: '공항철도', kind: 'train' },
      ],
    };
    const rows = dayTimeline(arrival, ['a'], [place('a', { stay: 60 })]);
    expect(freeGaps(rows, 90, 13 * 60)).toEqual([]);
  });
  it('ignores short breaks', () => {
    const places = [place('a', { stay: 60 }), place('b', { stay: 60 })];
    const plain: Day = { date: '2027-01-13', title: 'x', start: '13:00', plan: [] };
    expect(freeGaps(dayTimeline(plain, ['a', 'b'], places))).toEqual([]);
  });
});

describe('fillersFor', () => {
  it('suggests unpicked places of the day’s area that are open and fit the gap', () => {
    const places = [
      place('fits', { stay: 60 }),
      place('long', { stay: 300 }),
      place('picked', { stay: 30 }),
      place('far', { stay: 30, area: 'gero' }),
      place('shut', { stay: 30, closedWeekdays: [3] }),
    ];
    const ids = fillersFor(places, ['picked'], 'nagoya', '2027-01-13', 120).map((p) => p.id);
    expect(ids).toEqual(['fits']);
  });

  it('suggests only places still open long enough in that free time (#487: 갓쇼무라 after 18:00)', () => {
    const places = [
      place('day-only', { stay: 90, hours: '8:30–17:00 (입장 16:30까지)' }),
      place('evening', { stay: 60, hours: '10:00–21:00' }),
      place('unknown', { stay: 30 }),
    ];
    const at6pm = fillersFor(places, [], 'nagoya', '2027-01-13', 90, 3, 18 * 60).map((p) => p.id);
    expect(at6pm).toEqual(['evening', 'unknown']);
    const at1pm = fillersFor(places, [], 'nagoya', '2027-01-13', 120, 3, 13 * 60).map((p) => p.id);
    expect(at1pm).toContain('day-only');
  });

  it('puts places that may be closed that day after the sure ones (#366)', () => {
    const places = [
      place('unsure', { stay: 30, checkDates: { '2027-01-13': '겨울 폐쇄 안내' } }),
      place('sure', { stay: 30 }),
    ];
    expect(fillersFor(places, [], 'nagoya', '2027-01-13', 120).map((p) => p.id)).toEqual([
      'sure',
      'unsure',
    ]);
  });
});

describe('winter at the Ogimachi observatory (#366)', () => {
  it('is marked unsure on every trip day', () => {
    const ogi = PLACES.find((p) => p.id === 'ogimachi-view')!;
    for (const d of NAGOYA_2027.days) expect(ogi.checkDates?.[d.date]).toMatch(/겨울/);
  });
});

describe('mealIdeas (#399: restaurants right under a lunch or dinner)', () => {
  const food = (id: string, slot: NonNullable<Place['slot']>, extra: Partial<Place> = {}) =>
    place(id, { category: 'food', slot, ...extra });
  const places = [
    food('katsu', 'midday'),
    food('wings', 'evening'),
    food('cafe', 'morning'),
    food('shut', 'midday', { closedWeekdays: [2] }),
    food('far', 'midday', { area: 'gero' }),
    place('castle', { slot: 'midday' }),
    food('ramen', 'night'),
  ];
  const tue = '2027-01-12';

  it('suggests open restaurants of the day’s area that fit the meal', () => {
    expect(mealIdeas(places, [], 'nagoya', tue, '숙소에 짐 맡기고 점심').map((p) => p.id)).toEqual([
      'katsu',
    ]);
    expect(mealIdeas(places, [], 'nagoya', tue, '저녁 먹기').map((p) => p.id)).toEqual([
      'wings',
      'ramen',
    ]);
    expect(mealIdeas(places, [], 'nagoya', tue, '아침').map((p) => p.id)).toEqual(['cafe']);
  });

  it('skips picked ones, meals already arranged at the inn, and non-meals', () => {
    expect(mealIdeas(places, ['wings'], 'nagoya', tue, '저녁').map((p) => p.id)).toEqual(['ramen']);
    expect(mealIdeas(places, [], 'gero', tue, '료칸 저녁 식사와 온천')).toEqual([]);
    expect(mealIdeas(places, [], 'nagoya', tue, '나고야성')).toEqual([]);
  });
});

describe('meal ideas under a meal that already names its place (#487)', () => {
  it('does not offer the same restaurant again', () => {
    const ideas = mealIdeas(PLACES, [], 'gero', '2027-01-14', '점심 · 히다규 버거 (바덴바덴)');
    expect(ideas.map((p) => p.id)).not.toContain('gero-baden');
    expect(ideas.length).toBeGreaterThan(0);
  });
});

describe('식사 줄과 같은 가게를 고르면 한 줄만 (사용자 2026-12-17 "중복되는 정보도 있어")', () => {
  const day1 = NAGOYA_2027.days[0]!;
  it('drops the meal line once I picked the place it names', () => {
    const before = dayTimeline(day1, [], PLACES);
    expect(before.some((e) => e.kind === 'anchor' && e.item.title.includes('야마짱'))).toBe(true);
    const after = dayTimeline(day1, ['yamachan-honten'], PLACES);
    expect(after.some((e) => e.kind === 'anchor' && e.item.title.includes('야마짱'))).toBe(false);
    expect(after.filter((e) => e.kind === 'place' && e.row.id === 'yamachan-honten')).toHaveLength(
      1,
    );
  });
  it('keeps booked or fixed lines even when they name a picked place', () => {
    const day: Day = {
      ...day1,
      plan: [{ time: '18:30', title: '저녁 · 세카이노 야마짱 본점', kind: 'food', fixed: true }],
    };
    expect(dayTimeline(day, ['yamachan-honten'], PLACES).some((e) => e.kind === 'anchor')).toBe(
      true,
    );
  });
});

describe('picks that cannot fit (#710)', () => {
  it('does not push a place past its closing time: it stays and says it overlaps', () => {
    const rows = scheduleDay(
      ['a'],
      [place('a', { stay: 90, slot: 'afternoon', hours: '8:30–17:00' })],
      '2027-01-14',
      '09:30',
      [
        { start: 13 * 60, end: 15 * 60 },
        { start: 15 * 60, end: 18 * 60 },
      ],
    );
    expect(rows[0]?.start).toBe(13 * 60);
    expect(rows[0]?.warn).toMatch(/겹쳐요/);
  });
  it('never pushes a place into the night (no 23:35–25:35)', () => {
    const rows = scheduleDay(
      ['a'],
      [place('a', { stay: 120, slot: 'evening' })],
      '2027-01-14',
      '09:30',
      [{ start: 17 * 60, end: 21 * 60 + 30 }],
    );
    expect(rows[0]?.end).toBeLessThanOrEqual(22 * 60);
    expect(rows[0]?.warn).toMatch(/겹쳐요/);
  });
});

describe('a "pick one" line filled by my pick (#710)', () => {
  const choiceDay: Day = {
    date: '2027-01-14',
    title: '게로',
    start: '11:00',
    plan: [
      {
        time: '13:00',
        title: '오후 · A / B 중 하나',
        kind: 'sight',
        minutes: 120,
        options: [
          { id: 'o1', label: 'A', title: 'A', pick: '', detail: '', map: 'MAP-A', tags: [] },
          { id: 'o2', label: 'B', title: 'B', pick: '', detail: '', map: 'MAP-B', tags: [] },
        ],
      },
      { time: '15:00', title: '체크인', kind: 'stay' },
    ],
  };
  it('puts the picked option in that slot instead of after the whole day', () => {
    const rows = dayTimeline(
      choiceDay,
      ['a'],
      [place('a', { stay: 90, slot: 'afternoon', map: 'MAP-A', hours: '8:30–17:00' })],
    );
    const a = rows.find((r) => r.kind === 'place');
    expect(a?.kind === 'place' && a.row.start).toBe(13 * 60);
    expect(a?.kind === 'place' && a.row.warn).toBeFalsy();
  });
  it('real trip: the Gero day keeps 갓쇼무라 and 온천가 in daytime hours', () => {
    const gero = NAGOYA_2027.days[2]!;
    const rows = dayTimeline(gero, ['gero-gassho', 'gero-onsen'], PLACES);
    const picks = rows.flatMap((r) => (r.kind === 'place' ? [r.row] : []));
    expect(picks.map((r) => r.id)).toEqual(['gero-gassho', 'gero-onsen']);
    expect(picks[0]?.start).toBe(13 * 60);
    expect(picks[0]?.warn).toBeFalsy();
    for (const r of picks) expect(r.end).toBeLessThanOrEqual(22 * 60);
  });
});

describe('more picks than the day holds (#712)', () => {
  it('marks a place that would start late at night or end past midnight as not fitting', () => {
    const rows = scheduleDay(
      ['long', 'late'],
      [place('long', { stay: 600, slot: 'morning' }), place('late', { stay: 60, slot: 'morning' })],
      '2027-01-13',
      '13:00',
    );
    expect(rows[0]?.overflow).toBeFalsy();
    expect(rows[1]?.overflow).toBe(true);
    expect(rows[1]?.warn).toMatch(/하루에 다 못 들어가요/);
  });
  it('keeps a normal evening place as it is', () => {
    const rows = scheduleDay(
      ['night'],
      [place('night', { stay: 90, slot: 'night' })],
      '2027-01-13',
      '09:30',
    );
    expect(rows[0]?.overflow).toBeFalsy();
    expect(rows[0]?.warn).toBeFalsy();
  });
});
