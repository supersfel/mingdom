import { describe, expect, it } from 'vitest';
import { engagement, reelAlerts, RUN_HOURS, todayPlan } from './reels-report.ts';

// KST = UTC+9. 2026-12-11 13:30 KST.
const now = new Date('2026-12-11T04:30:00Z');
const reel = (title: string, createdAt: string) => ({ tag: `reels/${title}`, title, createdAt });

describe('todayPlan (#321: when videos go up, and when the next one comes)', () => {
  it('runs three times a day', () => {
    expect(RUN_HOURS).toEqual([8, 12, 19]);
  });

  it('puts today’s reels on their run slots and says when the next video comes', () => {
    const p = todayPlan(
      [reel('생굴', '2026-12-10T23:11:10Z'), reel('어제', '2026-12-10T03:10:00Z')],
      3,
      now,
    );
    expect(p.made).toBe(1);
    expect(p.target).toBe(3);
    expect(p.slots.map((s) => [s.hour, s.state, s.title ?? null])).toEqual([
      [8, 'done', '생굴'],
      [12, 'missed', null],
      [19, 'next', null],
    ]);
    expect(p.next).toEqual({ day: 'today', hour: 19, label: '오늘 오후 7시쯤' });
  });

  it('when today’s quota is met, the next one is tomorrow morning', () => {
    const p = todayPlan(
      [reel('a', '2026-12-10T23:11:00Z'), reel('b', '2026-12-11T03:10:00Z')],
      2,
      now,
    );
    expect(p.slots.map((s) => s.state)).toEqual(['done', 'done', 'rest']);
    expect(p.next).toEqual({ day: 'tomorrow', hour: 8, label: '내일 오전 8시쯤' });
  });

  it('after the last run of the day, the next one is tomorrow', () => {
    const late = new Date('2026-12-11T12:00:00Z'); // 21:00 KST
    const p = todayPlan([], 3, late);
    expect(p.slots.map((s) => s.state)).toEqual(['missed', 'missed', 'missed']);
    expect(p.next.label).toBe('내일 오전 8시쯤');
  });

  it('a run that is still within its window is "making", not missed', () => {
    const at = new Date('2026-12-11T03:05:00Z'); // 12:05 KST, run has ~15 min jitter
    expect(todayPlan([], 3, at).slots[1]?.state).toBe('making');
  });
});

describe('engagement', () => {
  it('sums views, likes and comments and gives comments per 1,000 views', () => {
    expect(
      engagement([
        { views: 580, likes: 2, comments: 1 },
        { views: 20, likes: 0, comments: 0 },
      ]),
    ).toEqual({ views: 600, likes: 2, comments: 1, commentsPer1k: 1.7 });
  });

  it('no views → no ratio', () => {
    expect(engagement([]).commentsPer1k).toBeNull();
  });
});

describe('reelAlerts', () => {
  it('keeps blocked reels issues and reels-related asks, nothing else', () => {
    const alerts = reelAlerts([
      {
        number: 325,
        title: 'asks',
        html_url: 'u325',
        body: '- [ ] 유튜브 댓글 권한 허용 (#432)\n- [ ] 여행 숙소 고르기\n- [x] 끝난 릴스 일',
        labels: [{ name: 'needs:user' }],
      },
      {
        number: 431,
        title: '릴스 자동 실행 실패: 업로드',
        html_url: 'u431',
        body: '',
        labels: [{ name: 'app:reels' }, { name: 'blocked' }],
      },
      { number: 5, title: 'x', html_url: 'u5', body: '', labels: [{ name: 'blocked' }] },
    ]);
    expect(alerts).toEqual([
      { kind: 'blocked', text: '#431 릴스 자동 실행 실패: 업로드', url: 'u431' },
      { kind: 'ask', text: '유튜브 댓글 권한 허용 (#432)', url: 'u325' },
    ]);
  });
});
