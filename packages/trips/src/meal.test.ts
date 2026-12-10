import { describe, expect, it } from 'vitest';
import { mealFacts } from './meal.ts';
import type { Place } from './places.ts';

const shop: Place = {
  id: 'udon',
  name: '야마모토야 소혼케 마쓰자카야점 (미소니코미 우동)',
  ja: '山本屋総本家 松坂屋店',
  area: 'nagoya',
  near: '사카에',
  category: 'food',
  blurb: '뚝배기에 끓인 빨간 된장 우동.',
  stay: 50,
  slot: 'midday',
  hours: '평일 11:00–14:30 · 16:30–20:30 · 주말 11:00–20:30',
  price: '니코미 우동 1,320엔 (세금 포함) · 특제 2,233엔',
  map: 'x',
  coord: { lat: 35.1654, lng: 136.9082, source: 'osm' },
  sources: [],
  checked: '2026-12-10',
};
const castle = {
  ...shop,
  id: 'castle',
  name: '나고야성',
  coord: { lat: 35.1856, lng: 136.8991, source: 'wd' },
};

describe('mealFacts (#401: enough to choose a restaurant at a glance)', () => {
  it('splits the name into the shop and the dish, and keeps the neighborhood', () => {
    const f = mealFacts(shop, '2027-01-12');
    expect(f.short).toBe('야마모토야 소혼케 마쓰자카야점');
    expect(f.dish).toBe('미소니코미 우동');
    expect(f.near).toBe('사카에');
  });
  it('shows that day’s hours, the first price, and the stay', () => {
    expect(mealFacts(shop, '2027-01-12').hours).toBe('11:00–14:30 · 16:30–20:30');
    expect(mealFacts(shop, '2027-01-16').hours).toBe('11:00–20:30'); // Saturday
    expect(mealFacts(shop, '2027-01-12').price).toBe('니코미 우동 1,320엔');
    const { hours: _, ...noHours } = shop;
    expect(mealFacts(noHours, '2027-01-12').hours).toBeNull();
  });
  it('says how far the next stop is', () => {
    expect(mealFacts(shop, '2027-01-12', castle).next).toEqual({ name: '나고야성', minutes: 20 });
    expect(mealFacts(shop, '2027-01-12').next).toBeNull();
  });
});
