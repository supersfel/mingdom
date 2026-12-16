import { describe, expect, it } from 'vitest';
import { recentReels } from './recent.ts';

const rel = (tag: string, name: string, created_at: string) => ({
  tag_name: tag,
  name,
  created_at,
});

describe('recentReels', () => {
  it('lists reels from the last N days, newest first, so a run does not repeat a topic', () => {
    const now = new Date('2026-12-08T00:00:00Z');
    expect(
      recentReels(
        [
          rel('reels/20261207-1035-card', '탕수육 부먹 찍먹', '2026-12-07T01:35:00Z'),
          rel('reels/20261130-0900-card', '오래된 것', '2026-11-30T00:00:00Z'),
          rel('v1.0.0', '다른 릴리스', '2026-12-07T00:00:00Z'),
          rel('reels/20261207-1900-story', '맞벌이 논쟁', '2026-12-07T10:00:00Z'),
        ],
        now,
        7,
      ),
    ).toEqual([
      { title: '맞벌이 논쟁', at: '2026-12-07T10:00:00Z', format: 'story' },
      { title: '탕수육 부먹 찍먹', at: '2026-12-07T01:35:00Z', format: 'card' },
    ]);
  });

  it('counts how many were made today (Korean day) for the 3-a-day budget', async () => {
    const { madeToday } = await import('./recent.ts');
    const list = [
      { title: 'a', at: '2026-12-07T15:10:00Z', format: 'card' }, // 12-08 00:10 KST
      { title: 'b', at: '2026-12-07T14:50:00Z', format: 'card' }, // 12-07 23:50 KST
    ];
    expect(madeToday(list, new Date('2026-12-08T03:00:00Z'))).toBe(1);
  });
});

describe('published time (#360)', () => {
  it('uses published_at, not the tag commit time, so a reel committed yesterday but published today counts as today', async () => {
    const { madeToday } = await import('./recent.ts');
    const now = new Date('2026-12-09T12:00:00Z');
    const list = recentReels(
      [
        {
          tag_name: 'reels/20261209-1810-story',
          name: '빈소 없이',
          created_at: '2026-12-08T10:35:17Z',
          published_at: '2026-12-09T09:10:34Z',
        },
      ],
      now,
      7,
    );
    expect(list[0]?.at).toBe('2026-12-09T09:10:34Z');
    expect(madeToday(list, now)).toBe(1);
  });

  it('falls back to created_at when published_at is missing (draft)', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const list = recentReels(
      [
        {
          tag_name: 'reels/x-card',
          name: 'a',
          created_at: '2026-12-09T01:00:00Z',
          published_at: null,
        },
      ],
      now,
      7,
    );
    expect(list[0]?.at).toBe('2026-12-09T01:00:00Z');
  });
});

describe('publishBlock (#547): no more than the day plan, one reel per slot', () => {
  it('lets a reel through while under the plan and nothing went out recently', async () => {
    const { publishBlock } = await import('./recent.ts');
    const list = [{ title: 'a', at: '2026-12-15T23:10:00Z', format: 'story' }]; // 08:10 KST
    expect(publishBlock(list, new Date('2026-12-16T03:10:00Z'), 3)).toBeNull();
  });

  it('stops when today already has the planned count', async () => {
    const { publishBlock } = await import('./recent.ts');
    const list = [
      { title: 'a', at: '2026-12-15T23:09:00Z', format: 'story' },
      { title: 'b', at: '2026-12-15T23:10:00Z', format: 'story' },
      { title: 'c', at: '2026-12-16T01:00:00Z', format: 'card' },
    ];
    expect(publishBlock(list, new Date('2026-12-16T09:10:00Z'), 3)).toMatch(/오늘 3개/);
  });

  it('stops a second reel in the same slot (PC and cloud both ran at 12:09, #547)', async () => {
    const { publishBlock } = await import('./recent.ts');
    const list = [{ title: '여친 동료', at: '2026-12-16T03:10:00Z', format: 'story' }];
    expect(publishBlock(list, new Date('2026-12-16T03:11:10Z'), 3)).toMatch(/여친 동료/);
  });

  it('allows the next slot once 40 minutes have passed', async () => {
    const { publishBlock } = await import('./recent.ts');
    const list = [{ title: 'a', at: '2026-12-16T03:10:00Z', format: 'story' }];
    expect(publishBlock(list, new Date('2026-12-16T03:51:00Z'), 3)).toBeNull();
  });
});
