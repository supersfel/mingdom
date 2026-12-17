import { describe, expect, it } from 'vitest';
import { shortHours as hoursOn } from './hours-short.ts';
import { PLACES } from './places-data.ts';

describe('일정 줄에는 그날 영업시간만 짧게 (#589, 사용자 2026-12-17 "주저리주저리 글은 많으면 안 돼")', () => {
  it('shows only that day’s hours', () => {
    const tower = '화~금·일 10:00–21:00 (입장 20:40) · 토 10:00–21:40 (입장 21:20)';
    expect(hoursOn(tower, '2027-01-12')).toBe('이날 10:00–21:00');
    expect(hoursOn(tower, '2027-01-16')).toBe('이날 10:00–21:40');
  });
  it('joins split hours and keeps text it cannot read', () => {
    expect(hoursOn('11:00–16:00 · 18:00–22:00', '2027-01-12')).toBe(
      '이날 11:00–16:00 · 18:00–22:00',
    );
    expect(hoursOn('예약제', '2027-01-12')).toBe('예약제');
    expect(hoursOn(undefined, '2027-01-12')).toBe('영업시간 확인 전');
  });
});

describe('일정에 든 곳이 "영업시간 확인 전"으로 뜨지 않게 (#609)', () => {
  const hoursOf = (id: string) => PLACES.find((p) => p.id === id)?.hours;

  it('늘 열린 곳·닫는 곳은 확인된 대로 짧게 보여요', () => {
    expect(hoursOn(hoursOf('hisaya-odori'), '2027-01-12')).toBe('무휴·무료 (공원)');
    expect(hoursOn(hoursOf('shirakawago'), '2027-01-13')).toBe('이날 08:00–17:00');
    expect(hoursOn(hoursOf('gero-onsen'), '2027-01-14')).toBe('거리·족욕은 늘 열려 있어요');
    expect(hoursOn(hoursOf('ogimachi-view'), '2027-01-13')).toBe('겨울엔 닫혀요');
  });
});
