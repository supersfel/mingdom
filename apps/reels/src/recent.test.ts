import { describe, expect, it } from 'vitest';
import {
  eveningSlot,
  growReady,
  nextFormat,
  recentReels,
  slotKey,
  slotTaken,
  slotsToFree,
  toonBlocked,
  toonTryTag,
  toonTryTime,
  withSlot,
  kstDay,
} from './recent.ts';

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

describe('nextFormat (#603)', () => {
  const r = (format: string, at = '2026-12-16T00:00:00Z') => ({ title: 't', at, format });
  const now = new Date('2026-12-17T12:00:00Z');
  const formats = { card: 0.2, story: 0.5, top3: 0, toon: 0.3 };

  it('picks the format furthest below its share in the last 7 days, so toon is not starved', () => {
    const list = [...Array(9)].map(() => r('story')).concat([r('card'), r('card')]);
    expect(nextFormat(formats, list, now)).toBe('toon');
  });

  it('never picks a format with zero share', () => {
    expect(nextFormat({ card: 0, story: 1, top3: 0, toon: 0 }, [], now)).toBe('story');
  });

  it('on an empty week takes the biggest share', () => {
    expect(nextFormat(formats, [], now)).toBe('story');
  });

  // #617: one toon (4~5 panels) uses ~5,500 of the 10,000 free neurons, and the quota frees up
  // about 24 hours after use, not at 09:00 KST. So one toon per rolling 24 hours.
  it('skips toon while one was drawn in the last 24 hours, even on the previous KST day', () => {
    const list = [r('toon', '2026-12-16T13:00:00Z')]; // 23 hours ago, yesterday in KST
    expect(nextFormat({ card: 0, story: 0.1, top3: 0, toon: 0.9 }, list, now)).toBe('story');
  });

  it('picks toon again once the last one is over 24 hours old', () => {
    const list = [r('toon', '2026-12-16T11:00:00Z')];
    expect(nextFormat({ card: 0, story: 0.1, top3: 0, toon: 0.9 }, list, now)).toBe('toon');
  });

  // #621: a failed toon run still spends neurons, and no toon had ever been released, so the
  // release-only check kept picking toon every few hours and the quota never came back.
  it('skips toon while a toon was tried (even unreleased) in the last 24 hours', () => {
    const tries = ['2026-12-17T03:09:00Z'];
    expect(nextFormat({ card: 0, story: 0.1, top3: 0, toon: 0.9 }, [], now, tries)).toBe('story');
  });

  it('ignores toon tries older than 24 hours', () => {
    const tries = ['2026-12-16T11:00:00Z'];
    expect(nextFormat({ card: 0, story: 0.1, top3: 0, toon: 0.9 }, [], now, tries)).toBe('toon');
  });
});

describe('nextFormat with sims (#1023)', () => {
  const r = (format: string, at: string) => ({ title: 't', at, format });
  const mix = { life: 0.67, sim: 0.33 };
  const now = new Date('2026-12-30T10:00:00Z'); // 19:00 KST
  it('starts sims when the week has none', () => {
    const week = [...Array(20)].map(() => r('life', '2026-12-28T00:00:00Z'));
    expect(nextFormat(mix, week, now)).toBe('sim');
  });
  it('makes at most one a Korean day, however far behind its share', () => {
    expect(nextFormat(mix, [r('sim', '2026-12-29T23:00:00Z')], now)).toBe('life'); // 08:00 today
    expect(
      nextFormat(mix, [r('life', now.toISOString()), r('sim', '2026-12-29T14:00:00Z')], now),
    ).toBe('life');
    const late = [...Array(6)].map(() => r('life', '2026-12-29T03:00:00Z'));
    expect(nextFormat(mix, [r('sim', '2026-12-29T14:00:00Z'), ...late], now)).toBe('sim');
  });
  // #1114: both first sims went out in the morning slot, where true stories get stuck too, so
  // their 0 and 14 views could not be told apart from the slot's.
  it('leaves the morning slot to other formats and takes the noon one', () => {
    expect(nextFormat(mix, [], new Date('2026-12-31T23:10:00Z'))).toBe('life'); // 08:10 KST
    const week = [...Array(20)].map(() => r('life', '2026-12-30T00:00:00Z'));
    expect(nextFormat(mix, week, new Date('2026-12-31T23:10:00Z'))).toBe('life');
    expect(nextFormat(mix, week, new Date('2027-01-01T01:59:00Z'))).toBe('life'); // 10:59
    expect(nextFormat(mix, week, new Date('2027-01-01T02:00:00Z'))).toBe('sim'); // 11:00
  });
  it('still makes a sim in the morning when the plan has nothing else', () => {
    expect(nextFormat({ life: 0, sim: 1 }, [], new Date('2026-12-31T23:10:00Z'))).toBe('sim');
  });
});

describe('toon tries (#621)', () => {
  it('names a try tag by its UTC minute and reads the time back', () => {
    const tag = toonTryTag(new Date('2026-12-18T03:09:41Z'));
    expect(tag).toBe('reels-spent/toon-20261218T0309Z');
    expect(toonTryTime(`refs/tags/${tag}`)).toBe('2026-12-18T03:09:00Z');
  });

  it('reads nothing from unrelated refs', () => {
    expect(toonTryTime('refs/tags/reels/20261218-1212-story')).toBeNull();
  });

  it('ignores hand-made pre-draw try tags (#631: one made right before a run blocked that run)', () => {
    expect(toonTryTime('refs/tags/reels-try/toon-20261218T1009Z')).toBeNull();
  });

  it('blocks a new toon draw within 24 hours of a try or a released toon', () => {
    const now = new Date('2026-12-18T12:00:00Z');
    const toon = { title: 't', at: '2026-12-18T01:00:00Z', format: 'toon' };
    expect(toonBlocked([], ['2026-12-18T03:09:00Z'], now)).toBe(true);
    expect(toonBlocked([toon], [], now)).toBe(true);
    expect(toonBlocked([], ['2026-12-17T11:00:00Z'], now)).toBe(false);
  });
});

describe('one reel per slot (#638: PC and cloud both posted 1~2 min apart; the second got 0~4 views)', () => {
  it('names the KST morning, noon and evening slots of a day', () => {
    expect(slotKey(new Date('2026-12-18T23:09:00Z'))).toBe('20261219-1'); // 08:09 KST
    expect(slotKey(new Date('2026-12-19T03:10:00Z'))).toBe('20261219-2'); // 12:10 KST
    expect(slotKey(new Date('2026-12-19T10:12:00Z'))).toBe('20261219-3'); // 19:12 KST
    expect(slotKey(new Date('2026-12-19T14:59:00Z'))).toBe('20261219-3'); // 23:59 KST
    expect(slotKey(new Date('2026-12-19T15:00:00Z'))).toBe('20261220-1'); // 00:00 KST next day
  });

  it('gives both runs of one slot the same key, even minutes apart', () => {
    expect(slotKey(new Date('2026-12-18T10:12:00Z'))).toBe(
      slotKey(new Date('2026-12-18T10:13:30Z')),
    );
  });
});

describe('slot handling after a failed run (#663)', () => {
  it('gives the slot back when the work throws, so the fallback run can post', async () => {
    const calls: string[] = [];
    const claim = async () => (calls.push('claim'), true);
    const release = async () => void calls.push('release');
    await expect(
      withSlot(claim, release, async () => {
        throw new Error('quota');
      }),
    ).rejects.toThrow('quota');
    expect(calls).toEqual(['claim', 'release']);
  });
  it('keeps the slot when the work succeeds, and skips work when the slot is taken', async () => {
    const calls: string[] = [];
    const release = async () => void calls.push('release');
    expect(
      await withSlot(
        async () => true,
        release,
        async () => 'ok',
      ),
    ).toBe('ok');
    expect(
      await withSlot(
        async () => false,
        release,
        async () => 'ok',
      ),
    ).toBe(null);
    expect(calls).toEqual([]);
  });
});

describe('growReady (#663: night grow ate the quota the morning toon needed)', () => {
  const now = new Date('2026-12-20T15:00:00Z');
  it('grows only after a toon already drew within 24h', () => {
    expect(growReady([], [], now)).toBe(false);
    expect(growReady([], ['2026-12-20T11:40:00Z'], now)).toBe(true);
  });
});

describe('duplicateBlock (#691): the same script never goes out twice', () => {
  const list = [
    { title: '사위만 빼고 킹크랩 먹은 장모님', at: '2026-12-19T23:27:36Z', format: 'story' },
  ];

  it('stops a reel whose title is already published (a stuck run woke up later)', async () => {
    const { duplicateBlock } = await import('./recent.ts');
    expect(duplicateBlock(list, ' 사위만 빼고  킹크랩 먹은 장모님 ')).toContain('킹크랩');
  });

  it('lets a new title through', async () => {
    const { duplicateBlock } = await import('./recent.ts');
    expect(duplicateBlock(list, '35살 모솔 vs 35살 백수')).toBeNull();
  });
});

describe('slotsToFree (#700)', () => {
  it('frees the slot of a deleted automatic reel so the remake can claim it again', () => {
    // 19:10 KST → slot 3; the claim happened a few minutes earlier, in the same slot.
    expect(slotsToFree('reels/20261221-1910-card', [])).toEqual(['20261221-3']);
  });

  it('also frees the previous slot when publishing crossed a slot boundary', () => {
    // Claimed at 10:55 (slot 1), published 11:03 (slot 2).
    expect(slotsToFree('reels/20261221-1103-story', [])).toEqual(['20261221-2', '20261221-1']);
  });

  it('keeps a slot another reel still fills, so deleting one does not allow a second post', () => {
    expect(
      slotsToFree('reels/20261221-1910-card', ['reels/20261221-1930-story', 'v1.0.0']),
    ).toEqual([]);
  });

  it('ignores tags that are not reels', () => {
    expect(slotsToFree('v1.0.0', [])).toEqual([]);
  });
});

describe('publish → delete → republish (#700)', () => {
  it('lets the remake claim the slot the deleted reel held', async () => {
    const slots = new Set<string>();
    const at = new Date('2026-12-21T10:08:00Z'); // 19:08 KST
    const claim = async () => (slots.has(slotKey(at)) ? false : (slots.add(slotKey(at)), true));
    const posted = await withSlot(
      claim,
      async () => {},
      async () => 'reels/20261221-1910-card',
    );
    expect(posted).toBe('reels/20261221-1910-card');
    for (const k of slotsToFree(posted!, [])) slots.delete(k);
    expect(
      await withSlot(
        claim,
        async () => {},
        async () => 'remade',
      ),
    ).toBe('remade');
  });
});

describe('kstDay (#730)', () => {
  it('dates a morning upload on its Korean day, not the UTC day before', () => {
    expect(kstDay(Date.parse('2026-12-13T23:31:00Z'))).toBe('2026-12-14');
    expect(kstDay(Date.parse('2026-12-14T10:12:00Z'))).toBe('2026-12-14');
  });
});

describe('eveningSlot', () => {
  it("is the same Korean day's third slot, so a teaser takes the evening reel's place (#988)", () => {
    expect(slotKey(eveningSlot(new Date('2026-12-29T05:20:00Z')))).toBe('20261229-3'); // 14:20 KST
    expect(slotKey(eveningSlot(new Date('2026-12-28T23:30:00Z')))).toBe('20261229-3'); // 08:30 KST
    expect(slotKey(eveningSlot(new Date('2026-12-29T14:59:00Z')))).toBe('20261229-3'); // 23:59 KST
    expect(slotKey(eveningSlot(new Date('2026-12-29T15:00:00Z')))).toBe('20261230-3'); // next day
  });
});

describe('slotTaken (#1010): the cloud run stops before sending a script to a filled slot', () => {
  const evening = new Date('2026-12-29T10:08:00Z'); // 19:08 KST, slot 3

  it('is true when a teaser or another run already claimed this slot', () => {
    expect(slotTaken(['refs/tags/reels-slot/20261229-3'], evening)).toBe(true);
  });

  it('ignores the other slots of the day and longer tags with the same start', () => {
    const refs = [
      'refs/tags/reels-slot/20261229-1',
      'refs/tags/reels-slot/20261228-3',
      'refs/tags/reels-slot/20261229-30',
    ];
    expect(slotTaken(refs, evening)).toBe(false);
  });

  it('is false when nothing was claimed', () => {
    expect(slotTaken([], evening)).toBe(false);
  });
});
