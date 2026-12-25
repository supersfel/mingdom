import { describe, expect, it } from 'vitest';
import { NAGOYA_2027 } from './nagoya-2027.ts';
import { bookedStays } from './stays.ts';

describe('내 구글맵 목록을 종류별로 (#778, 사용자 2026-12-25)', () => {
  const lists = NAGOYA_2027.googleLists!;
  it('has one list each for food, cafes, sights and stays, with its own icon and link', () => {
    expect(lists.map((l) => l.kind)).toEqual(['맛집', '카페', '여행지', '숙소']);
    expect(new Set(lists.map((l) => l.icon)).size).toBe(4);
    expect(new Set(lists.map((l) => l.url)).size).toBe(4);
    for (const l of lists)
      expect(l.url).toMatch(/^https:\/\/www\.google\.com\/maps\/@.*!2s[\w-]{22}!3e3$/);
  });
  it('keeps only the hotels that are booked', () => {
    const booked = bookedStays(NAGOYA_2027.stays!.list, NAGOYA_2027.bookings!);
    expect(booked.map((s) => s.id).sort()).toEqual(['apa-ekimae', 'fugaku', 'ibis-styles-nagoya']);
    expect(lists.find((l) => l.kind === '숙소')!.count).toBe(booked.length);
  });
});
