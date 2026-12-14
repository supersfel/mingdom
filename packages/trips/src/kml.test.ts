import { describe, expect, it } from 'vitest';
import { tripKml } from './kml.ts';
import type { Place } from './places.ts';
import type { Stay } from './stays.ts';

const place = (id: string, extra: Partial<Record<keyof Place, unknown>> = {}): Place =>
  ({
    id,
    name: `${id} 이름`,
    ja: `${id}城`,
    area: 'nagoya',
    category: 'sight',
    blurb: '설명 한 줄',
    map: `${id}城 名古屋`,
    hours: '9:00–16:30',
    price: '500엔',
    sources: [],
    coord: { lat: 35.18, lng: 136.9, source: 'x' },
    ...extra,
  }) as Place;

const stay = {
  id: 'apa',
  nights: ['nagoya'],
  name: '아파 호텔',
  short: '아파',
  ja: 'アパホテル',
  near: '나고야역',
  kind: 'hotel',
  price: '1박 약 8만 원',
  why: '',
  map: 'アパホテル 名古屋駅前',
  coord: { lat: 35.17, lng: 136.87, source: 'x' },
  links: [],
  checked: '2026-12-14',
} as unknown as Stay;

describe('구글 지도에 핀으로 (사용자 2026-12-14)', () => {
  const kml = tripKml({
    places: [
      place('castle'),
      place('ramen', { category: 'food' }),
      place('nopin', { coord: undefined }),
    ],
    picks: ['ramen'],
    stays: [stay],
  });

  it('puts every place with a location on, in Korean, in layers I can switch', () => {
    expect(kml.match(/<Placemark>/g)).toHaveLength(3);
    expect(kml).toContain('<name>castle 이름</name>');
    expect(kml).toContain('<Folder><name>♥ 고른 곳</name><Placemark><name>ramen 이름</name>');
    expect(kml).toContain('<Folder><name>🏯 구경하기</name>');
    expect(kml).toContain('<Folder><name>🏨 숙소</name><Placemark><name>아파 호텔</name>');
    expect(kml).toContain('<coordinates>136.9,35.18,0</coordinates>');
  });

  it('describes each pin, with a link to the real Google place for reviews', () => {
    expect(kml).toContain('설명 한 줄');
    expect(kml).toContain('영업 9:00–16:30');
    expect(kml).toContain(
      'https://www.google.com/maps/search/?api=1&amp;query=castle%E5%9F%8E%20%E5%90%8D%E5%8F%A4%E5%B1%8B',
    );
  });

  it('escapes what would break the file', () => {
    expect(tripKml({ places: [place('a', { name: 'A & <B>' })], picks: [], stays: [] })).toContain(
      'A &amp; &lt;B&gt;',
    );
  });
});
