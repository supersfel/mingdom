import { describe, expect, it } from 'vitest';
import { PLACES } from './places-data.ts';
import { placeStatus, reviewUrl, type Place } from './places.ts';

const base: Place = {
  id: 'x',
  name: '테스트',
  ja: 'テスト',
  area: 'nagoya',
  category: 'sight',
  blurb: '',
  map: 'テスト',
  checked: '2026-12-03',
  sources: [{ label: '공식', url: 'https://example.com' }],
};

describe('placeStatus', () => {
  it('is closed on a weekly closed day (0=Sun)', () => {
    const p = { ...base, closedWeekdays: [1] };
    expect(placeStatus(p, '2027-01-11')).toMatchObject({ kind: 'closed' }); // Mon
    expect(placeStatus(p, '2027-01-12')).toMatchObject({ kind: 'open' }); // Tue
  });
  it('is closed on a listed date and says why', () => {
    const p = { ...base, closedDates: { '2027-01-15': '매월 셋째 금요일 휴관' } };
    expect(placeStatus(p, '2027-01-15')).toEqual({ kind: 'closed', why: '매월 셋째 금요일 휴관' });
  });
  it('asks to check on a date it could not confirm', () => {
    const p = { ...base, checkDates: { '2027-01-12': '공휴일 다음날 휴관 가능' } };
    expect(placeStatus(p, '2027-01-12')).toEqual({ kind: 'check', why: '공휴일 다음날 휴관 가능' });
  });
});

describe('reviewUrl', () => {
  it('searches Naver blogs for the place name with 후기', () => {
    const url = new URL(reviewUrl(base));
    expect(url.hostname).toBe('search.naver.com');
    expect(url.searchParams.get('query')).toBe('테스트 후기');
  });
});

describe('PLACES data', () => {
  it('has unique ids and at least 25 candidates', () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    expect(PLACES.length).toBeGreaterThanOrEqual(25);
  });
  it('gives every place a source link and a checked date', () => {
    for (const p of PLACES) {
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      for (const s of p.sources) expect(s.url, p.id).toMatch(/^https:\/\//);
      expect(p.checked, p.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it('gives every place a rough stay time and a time of day, so courses can be built', () => {
    for (const p of PLACES) {
      expect(p.stay, p.id).toBeGreaterThanOrEqual(30);
      expect(p.slot, p.id).toBeTruthy();
    }
  });
  it('has a pin for every visitable spot (only tours and bus routes have none) (#162)', () => {
    const pinless = PLACES.filter(
      (p) => !p.coord && !p.id.endsWith('-tour') && !p.id.endsWith('-bus'),
    );
    // 2026-12-15: the last three (yokoi-sumiyoshi, torigin-honten, yuamiya) got their official
    // address geocoded by GSI, so nothing is waiting any more.
    const waiting: string[] = [];
    // The climbing gyms are in neither Wikidata nor OpenStreetMap: their official address is
    // geocoded by the Japanese government's address search (GSI), never guessed.
    expect(pinless.map((p) => p.id)).toEqual(waiting);
  });

  it('takes coordinates only from Wikipedia, Wikidata, OpenStreetMap or GSI address search', () => {
    for (const p of PLACES.filter((x) => x.coord))
      expect(p.coord!.source, p.id).toMatch(
        /^https:\/\/(ja\.wikipedia\.org|www\.wikidata\.org|www\.openstreetmap\.org|msearch\.gsi\.go\.jp\/address-search)\//,
      );
  });

  it('only pins places whose coordinates come with a source', () => {
    for (const p of PLACES.filter((x) => x.coord)) {
      expect(p.coord!.source, p.id).toMatch(/^https:\/\//);
      expect(p.coord!.lat, p.id).toBeGreaterThan(34);
      expect(p.coord!.lat, p.id).toBeLessThan(37);
      expect(p.coord!.lng, p.id).toBeGreaterThan(135);
      expect(p.coord!.lng, p.id).toBeLessThan(138);
    }
  });
  it('includes the late-night climbing gym and flags the known trip-date closures', () => {
    const knot = PLACES.find((p) => p.id === 'knot')!;
    expect(knot.hours).toContain('24:00');
    expect(placeStatus(knot, '2027-01-12').kind).toBe('open');
    expect(
      placeStatus(
        PLACES.find((p) => p.id === 'science-museum')!,
        '2027-01-15',
      ).kind,
    ).toBe('closed');
    expect(
      placeStatus(
        PLACES.find((p) => p.id === 'railway-park')!,
        '2027-01-12',
      ).kind,
    ).toBe('closed');
    expect(
      placeStatus(
        PLACES.find((p) => p.id === 'horaiken')!,
        '2027-01-13',
      ).kind,
    ).toBe('closed');
    expect(
      placeStatus(
        PLACES.find((p) => p.id === 'gero-museum')!,
        '2027-01-14',
      ).kind,
    ).toBe('closed');
  });
});

describe('routeUrl', () => {
  it('opens a Google Maps route through the places in order', async () => {
    const { routeUrl } = await import('./places.ts');
    const url = new URL(routeUrl([{ map: 'A' }, { map: 'B' }, { map: 'C' }, { map: 'D' }]));
    expect(url.hostname).toBe('www.google.com');
    expect(url.pathname).toBe('/maps/dir/');
    expect(url.searchParams.get('origin')).toBe('A');
    expect(url.searchParams.get('destination')).toBe('D');
    expect(url.searchParams.get('waypoints')).toBe('B|C');
    expect(url.searchParams.get('api')).toBe('1');
  });
  it('is a plain place link for one stop and empty for none', async () => {
    const { routeUrl, placeMapUrl } = await import('./places.ts');
    expect(routeUrl([{ map: 'A' }])).toBe(placeMapUrl({ map: 'A' }));
    expect(routeUrl([])).toBe('');
  });
});

describe('place photos', () => {
  const withPhoto = PLACES.filter((p) => p.photo);
  it('has a photo for almost every place, restaurants included (#406)', () => {
    expect(withPhoto.length).toBeGreaterThanOrEqual(35);
    // 유튜브픽 shops (#564) are small local places with no free-licensed photo; their card links
    // the moment in the video instead.
    const food = PLACES.filter((p) => p.category === 'food' && !p.youtube);
    // The 4 dinner places added 2026-12-10 wait for free-licensed photos (Wikimedia was unreachable).
    expect(food.filter((p) => !p.photo).length).toBeLessThanOrEqual(5);
  });
  it('says when a photo is not of the place itself (dish, other branch, example)', () => {
    for (const { photo, id } of withPhoto) {
      if (photo!.subject === undefined) continue;
      expect(photo!.subject.length, id).toBeGreaterThan(0);
      expect(photo!.subject.length, id).toBeLessThanOrEqual(24);
    }
    expect(PLACES.find((p) => p.id === 'horaiken')!.photo!.subject).toMatch(/대표 음식/);
  });
  it('only uses Wikimedia https images with a credit and a license', () => {
    for (const { photo, id } of withPhoto) {
      expect(photo!.src, id).toMatch(/^https:\/\/(thumb|upload)\.wikimedia\.org\//);
      expect(photo!.page, id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(photo!.credit.length, id).toBeGreaterThan(0);
      expect(photo!.credit, id).not.toMatch(/[<>]/);
      expect(photo!.license, id).not.toBe('');
      expect(photo!.w, id).toBeGreaterThan(0);
      expect(photo!.h, id).toBeGreaterThan(0);
    }
  });
});

import { groupPlaces } from './places.ts';

describe('groupPlaces', () => {
  const p = (id: string, category: Place['category'], extra: Partial<Place> = {}): Place => ({
    ...base,
    id,
    category,
    ...extra,
  });
  it('groups by kind in a fixed order, my places last, closed ones at the end of each group', () => {
    const groups = groupPlaces(
      [
        p('u:1', 'sight'),
        p('ramen', 'food'),
        p('shut', 'sight', { closedWeekdays: [2] }),
        p('castle', 'sight'),
        p('tower', 'view'),
        p('coffee', 'cafe'),
      ],
      '2027-01-12', // Tuesday
    );
    // Rest and shopping first, sights together (사용자 2026-12-11 "관광만 위주").
    expect(groups.map((g) => [g.key, g.places.map((x) => x.id)])).toEqual([
      ['cafe', ['coffee']],
      ['food', ['ramen']],
      ['sight', ['castle', 'tower', 'shut']],
      ['mine', ['u:1']],
    ]);
    expect(groups[0]!.label).toContain('쉬어가기');
  });
});

describe('more Nagoya candidates (#162)', () => {
  const byId = (id: string) => PLACES.find((p) => p.id === id);
  it('adds the zoo, the garden, the art museum and Osu Kannon with sources and pins', () => {
    for (const id of ['higashiyama', 'shirotori', 'art-museum', 'osu-kannon']) {
      const p = byId(id);
      expect(p, id).toBeDefined();
      expect(p!.coord, id).toBeDefined();
      expect(p!.sources.length, id).toBeGreaterThan(0);
    }
  });
  it('marks Tue 1/12 closed where the day after the 1/11 holiday is the rest day', () => {
    for (const id of ['higashiyama', 'shirotori', 'art-museum', 'science-museum'])
      expect(byId(id)!.closedDates?.['2027-01-12'], id).toMatch(/성인의 날/);
  });
  it('gives the paid museums their official adult price (2026-12-15)', () => {
    const prices: Record<string, RegExp> = {
      'tokugawa-museum': /2,000엔/,
      'science-museum': /1,000엔/,
      'railway-park': /1,200엔/,
      aquarium: /2,030엔/,
    };
    for (const [id, price] of Object.entries(prices)) expect(byId(id)!.price, id).toMatch(price);
  });
  it('gives the climbing gym, sword hall and Torigin course their official price (2026-12-16)', () => {
    const rock = byId('colorful-rock')!;
    expect(rock.price).toMatch(/체험 2,200엔/);
    expect(rock.price).toMatch(/평일 1일 1,900엔/);
    expect(rock.price).toMatch(/등록비 1,000엔/);
    expect(rock.sources.map((s) => s.url)).toContain('https://colorfulrock.com/');
    expect(rock.checked).toBe('2026-12-16');
    expect(byId('kusanagi-kan')!.price).toMatch(/500엔.*공통권 800엔/);
    expect(byId('torigin-honten')!.price).toMatch(/5,800엔/);
  });
  it('says Osu Kannon main hall hours and that it is free (nagoya-info, 2026-12-15)', () => {
    const osu = byId('osu-kannon')!;
    expect(osu.hours).toMatch(/6:00–19:00/);
    expect(osu.price).toMatch(/무료/);
    expect(osu.note).not.toMatch(/못 찾음/);
  });
  it('says when the Oasis 21 rooftop and the Gero public bath are open', () => {
    expect(byId('oasis21')!.hours).toMatch(/10:00–21:00/);
    expect(byId('gero-onsen')!.note).toMatch(/10:00–20:45.*470엔/);
    const bath = byId('shirasagi')!;
    expect(bath.hours).toMatch(/10:00–20:45/);
    expect(bath.price).toMatch(/어른 470엔/);
    expect(bath.sources.map((s) => s.url)).toContain('https://www.gero-spa.com/spot/detail_3.html');
  });
});

describe('how to get there (#176)', () => {
  it('cites one of the place’s own sources for every access line', () => {
    for (const p of PLACES.filter((x) => x.access)) {
      expect(
        p.sources.map((s) => s.url),
        p.id,
      ).toContain(p.access!.source);
      expect(p.access!.text.length, p.id).toBeLessThanOrEqual(60);
    }
  });
  it('knows the way to the main Nagoya sights', () => {
    const access = (id: string) => PLACES.find((p) => p.id === id)?.access?.text ?? '';
    expect(access('nagoya-castle')).toMatch(/나고야조/);
    expect(access('atsuta')).toMatch(/진구니시/);
    expect(PLACES.filter((p) => p.access).length).toBeGreaterThanOrEqual(15);
  });
});

describe('routeUrl walking (사용자 2026-12-10)', () => {
  it('asks Google Maps for walking directions on a short leg', async () => {
    const { routeUrl } = await import('./places.ts');
    const url = new URL(routeUrl([{ map: 'A' }, { map: 'B' }], 'walking'));
    expect(url.searchParams.get('travelmode')).toBe('walking');
  });
});

describe('routeUrl with stops in between (#696)', () => {
  it('uses walking when there are waypoints: Google Maps has no multi-stop transit', async () => {
    const { routeUrl } = await import('./places.ts');
    const url = new URL(routeUrl([{ map: 'A' }, { map: 'B' }, { map: 'C' }]));
    expect(url.searchParams.get('waypoints')).toBe('B');
    expect(url.searchParams.get('travelmode')).toBe('walking');
  });
  it('keeps transit for a single leg', async () => {
    const { routeUrl } = await import('./places.ts');
    const url = new URL(routeUrl([{ map: 'A' }, { map: 'B' }]));
    expect(url.searchParams.get('travelmode')).toBe('transit');
  });
});

describe('추천 순위 (사용자 2026-12-10)', () => {
  it('ranks known places only, each number once, each with a reason', async () => {
    const { PLACE_RANKS } = await import('./places-rank.ts');
    const ids = new Set(PLACES.map((p) => p.id));
    const ns = Object.values(PLACE_RANKS).map((r) => r.n);
    expect(new Set(ns).size).toBe(ns.length);
    for (const [id, r] of Object.entries(PLACE_RANKS)) {
      expect(ids.has(id), id).toBe(true);
      expect(r.why.length).toBeGreaterThan(10);
    }
  });
  it('lists the top picks in order', async () => {
    const { topPicks } = await import('./places.ts');
    const top = topPicks(PLACES, 3);
    expect(top.map((p) => p.rank!.n)).toEqual([1, 2, 3]);
  });
});

describe('카페·쇼핑·걷기 (사용자 2026-12-11)', () => {
  const byId = (id: string) => PLACES.find((p) => p.id === id)!;
  it('has cafes and shopping in Nagoya and Gero, with sources and hours', () => {
    for (const id of ['donki-sakae', 'jr-takashimaya', 'matsuzakaya-nagoya', 'bonbon', 'yuamiya']) {
      const p = byId(id);
      expect(p, id).toBeDefined();
      expect(p.hours, id).toBeTruthy();
      expect(p.sources.length, id).toBeGreaterThan(0);
    }
    expect(byId('donki-sakae').category).toBe('shop');
    expect(byId('yuamiya').category).toBe('cafe');
    expect(byId('komeda-unimall').category).toBe('cafe');
    expect(PLACES.filter((p) => p.category === 'cafe' && p.area === 'gero').length).toBeGreaterThan(
      0,
    );
  });
  it('marks how much walking each place takes, for every listed place', () => {
    for (const p of PLACES) expect(p.walk, p.id).toMatch(/^(easy|some|much)$/);
    expect(byId('yuamiya').walk).toBe('easy');
    expect(byId('higashiyama').walk).toBe('much');
  });
});

describe('나고야 모닝 (사용자 2026-12-11)', () => {
  it('eats the hotel breakfast on the Gero day, so no cafe ideas there (사용자 2026-12-15 "호텔조식이있는데")', async () => {
    const { mealIdeas } = await import('./schedule.ts');
    const { NAGOYA_2027 } = await import('./nagoya-2027.ts');
    const day = NAGOYA_2027.days.find((d) => d.date === '2027-01-14')!;
    const breakfast = day.plan.find((i) => /조식/.test(i.title))!;
    expect(breakfast.area).toBe('nagoya');
    expect(mealIdeas(PLACES, [], breakfast.area!, day.date, breakfast.title)).toEqual([]);
    // A plain breakfast stop still gets morning cafes.
    const ideas = mealIdeas(PLACES, [], 'nagoya', day.date, '아침 · 나고야 모닝 (카페)');
    expect(ideas.map((p) => p.id)).toContain('komeda-unimall');
  });
});

import { closedText } from './places.ts';
describe('closedText (후보에 날짜 고르기 없이)', () => {
  const p = { id: 'x', name: 'x', area: 'nagoya', category: 'sight', closedWeekdays: [3] } as never;
  it('names the trip days it is closed', () => {
    expect(closedText(p, ['2027-01-12', '2027-01-13', '2027-01-14'])).toBe('1/13 휴관');
  });
  it('says so when it is closed the whole trip, and nothing when always open', () => {
    expect(closedText(p, ['2027-01-13'])).toBe('여행 내내 휴관');
    expect(closedText(p, ['2027-01-12'])).toBe('');
  });
});
