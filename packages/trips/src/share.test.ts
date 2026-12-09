import { describe, expect, it } from 'vitest';
import type { Place } from './places.ts';
import type { Day } from './plan.ts';
import { dayShareText } from './share.ts';

const day: Day = {
  date: '2027-01-12',
  title: '도착 · 성 구경',
  plan: [{ time: '08:00', title: '인천 → 나고야', fixed: true }],
};
const castle = { id: 'castle', name: '나고야성' } as Place;

describe('dayShareText (#368)', () => {
  it('writes the day as plain lines in time order, places with their stay', () => {
    const text = dayShareText(
      '나고야',
      day,
      0,
      [
        { kind: 'anchor', time: 480, item: day.plan[0]! },
        { kind: 'place', row: { id: 'castle', start: 780, end: 900 } },
        { kind: 'place', row: { id: 'gone', start: 930, end: 960 } },
      ],
      [castle],
    );
    expect(text).toBe(
      [
        '[나고야] 1일 차 · 1월 12일 (화)',
        '도착 · 성 구경',
        '',
        '08:00 인천 → 나고야',
        '13:00 나고야성 (약 2시간)',
      ].join('\n'),
    );
  });

  it('says so when nothing is planned', () => {
    expect(dayShareText('나고야', { ...day, plan: [] }, 1, [], [])).toContain('아직 일정이 없어요');
  });
});
