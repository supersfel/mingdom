import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  HONGDAE_DAY,
  OUTINGS,
  naverPlaceUrl,
  naverRouteUrl,
  outingShareText,
  orderTotal,
  parseHome,
  parseVisits,
  reservable,
  type Spot,
  type Visit,
} from './outings.ts';
import { TRIPS } from './index.ts';
import { toMinutes } from './timeline.ts';

const from: Spot = { name: '가 & 나', lat: 37.5593137, lng: 126.9238721, placeId: '1' };
const to: Spot = { name: '정체', lat: 37.5563373, lng: 126.9063848, placeId: '2025385642' };

describe('홍대 당일치기 (#1002)', () => {
  it('keeps the four places in the order and at the times the user gave', () => {
    expect(HONGDAE_DAY.stops.map((s) => [s.time, s.name])).toEqual([
      ['13:00', '23플래터'],
      ['14:30', '크랑크랑'],
      ['17:00', '연남주막1987'],
      ['20:00', '정체 (망원정체)'],
    ]);
  });

  it('leaves enough time to get from each place to the next', () => {
    const { stops, legs } = HONGDAE_DAY;
    expect(legs).toHaveLength(stops.length - 1);
    legs.forEach((leg, i) =>
      expect(toMinutes(stops[i]!.until) + leg.minutes).toBeLessThanOrEqual(
        toMinutes(stops[i + 1]!.time),
      ),
    );
  });

  it('gives every place menus with prices, hours, a photo, its Naver page and a checked date', () => {
    for (const s of HONGDAE_DAY.stops) {
      expect(s.menus.length).toBeGreaterThanOrEqual(3);
      for (const m of s.menus) expect(m.price).toMatch(/원$|시가|가격/);
      expect(s.hours).toMatch(/\d{2}:\d{2}/);
      expect(s.photo).toMatch(/^https:\/\/search\.pstatic\.net\//);
      expect(s.placeId).toMatch(/^\d+$/);
    }
    expect(HONGDAE_DAY.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('has ids that no trip uses', () => {
    const ids = [...OUTINGS, ...TRIPS].map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('never carries where home is: this repo is public', () => {
    const src = readFileSync(new URL('./outings.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/아파트|인천|연수/);
  });
});

describe('Naver Map links', () => {
  it('opens a place page', () => {
    expect(naverPlaceUrl(to)).toBe('https://map.naver.com/p/entry/place/2025385642');
  });

  it('opens directions on the web with both ends in map coordinates', () => {
    const url = naverRouteUrl(from, to, 'transit');
    expect(url).toMatch(/^https:\/\/map\.naver\.com\/p\/directions\/14129100\.8\d*,4517357\.3\d*,/);
    expect(url).toContain('%EA%B0%80%20%26%20%EB%82%98,1,PLACE_POI/14127154.1');
    expect(url).toMatch(/\/-\/transit$/);
  });

  it('opens the Naver Map app on Android, and the web page when it is not installed', () => {
    const url = naverRouteUrl(from, to, 'walk', true);
    expect(url).toMatch(/^intent:\/\/route\/walk\?slat=37\.5593137&slng=126\.9238721&sname=/);
    expect(url).toContain('dlat=37.5563373&dlng=126.9063848');
    expect(url).toContain('package=com.nhn.android.nmap;');
    const fallback = /S\.browser_fallback_url=([^;]+);end$/.exec(url)?.[1] ?? '';
    expect(decodeURIComponent(fallback)).toBe(naverRouteUrl(from, to, 'walk'));
  });
});

describe('parseHome', () => {
  const home = {
    name: '우리 집',
    lat: 37.5,
    lng: 126.9,
    placeId: '9',
    go: { leave: '11:00', minutes: 90, text: '지하철' },
    back: { leave: '22:00', minutes: 95, text: '지하철' },
  };
  it('reads what was saved', () => expect(parseHome(JSON.stringify(home))).toEqual(home));
  it('is null for anything broken', () => {
    expect(parseHome(undefined)).toBeNull();
    expect(parseHome('{')).toBeNull();
    expect(parseHome('null')).toBeNull();
    expect(parseHome(JSON.stringify({ ...home, lat: 'x' }))).toBeNull();
    expect(parseHome(JSON.stringify({ ...home, go: { leave: '11시' } }))).toBeNull();
  });
});

describe('outingShareText', () => {
  it('lists times, places and links without where home is', () => {
    const text = outingShareText(HONGDAE_DAY, '2027-01-02');
    expect(text).toContain('[홍대 당일치기] 1월 2일 (토)');
    expect(text).toContain('13:00 23플래터');
    expect(text).toContain('https://map.naver.com/p/entry/place/1637809662');
    expect(text).not.toMatch(/집|아파트/);
  });
  it('works before a date is picked', () =>
    expect(outingShareText(HONGDAE_DAY, null).split('\n')[0]).toBe('[홍대 당일치기]'));
});

describe('visit plan (#1006)', () => {
  const stop: Visit = {
    offer: '식사 제공',
    credit: 30000,
    window: ['12:00', '19:00'],
    order: [
      { name: '가', price: 14000, why: '대표' },
      { name: '나', price: 12000, why: '인기' },
    ],
    tip: '팁',
    shots: ['간판'],
  };
  it('reads what was saved and drops broken places only', () => {
    const plan = parseVisits(JSON.stringify({ note: '메모', stops: { a: stop, b: { offer: 1 } } }));
    expect(plan).toEqual({ note: '메모', stops: { a: stop } });
  });
  it('is null when missing or broken', () => {
    for (const bad of [undefined, '{', 'null', '[]', '{"note":"x"}'])
      expect(parseVisits(bad)).toBeNull();
  });
  it('adds up the order', () => expect(orderTotal(stop.order)).toBe(26000));
  it('knows whether a time can be reserved, ends included', () => {
    expect(reservable(['12:00', '19:00'], '13:00')).toBe(true);
    expect(reservable(['12:00', '19:00'], '19:00')).toBe(true);
    expect(reservable(['12:00', '19:00'], '19:30')).toBe(false);
  });
});
