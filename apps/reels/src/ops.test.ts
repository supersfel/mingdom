import { describe, expect, it } from 'vitest';
import {
  viewerOnly,
  subjectParticle,
  analyzeVideos,
  applyDecision,
  DEFAULT_STRATEGY,
  parseDecide,
  appendHistory,
  readStrategy,
  reportMarkdown,
  rowsFromReport,
  yppGates,
  yppProgress,
  type ChannelMetrics,
  type VideoPerf,
} from './ops.ts';

const channel = (over: Partial<ChannelMetrics> = {}): ChannelMetrics => ({
  date: '2026-12-11',
  subs: 100,
  uploads90: 10,
  views90: 1_000_000,
  watchHours365: 500,
  pace: { subsPerDay: 10, viewsPerDay: 100_000, hoursPerDay: 5 },
  ...over,
});

const video = (over: Partial<VideoPerf> = {}): VideoPerf => ({
  id: 'v',
  tag: 'reels/20261201-0800-story',
  title: 't',
  format: 'story',
  publishedAt: '2026-12-01',
  ageDays: 10,
  views: 1000,
  likes: 50,
  comments: 10,
  shares: 2,
  avgViewPct: 80,
  avgViewSec: 25,
  subsGained: 1,
  ...over,
});

describe('YPP gates (#423, support.google.com/youtube/answer/72851 · blog.youtube 2026-08, 확인 2026-12-11)', () => {
  it('uses the current thresholds before 2027-02-01', () => {
    const full = yppGates('2027-01-31').find((g) => g.id === 'full')!;
    expect(full).toMatchObject({ subs: 1000, shortsViews90: 10_000_000, watchHours365: 4000 });
    const exp = yppGates('2027-01-31').find((g) => g.id === 'expanded')!;
    expect(exp).toMatchObject({ subs: 500, uploads90: 3, shortsViews90: 3_000_000 });
  });
  it('doubles the ad-revenue gate from 2027-02-01', () => {
    const full = yppGates('2027-02-01').find((g) => g.id === 'full')!;
    expect(full).toMatchObject({ subs: 1000, shortsViews90: 20_000_000, watchHours365: 8000 });
  });
});

describe('yppProgress', () => {
  const full = yppGates('2026-12-11').find((g) => g.id === 'full')!;
  it('gives the share of each bar and the days to reach the gate at the current pace', () => {
    const p = yppProgress(channel(), full);
    expect(p.subs).toBeCloseTo(0.1);
    expect(p.views).toBeCloseTo(0.1);
    expect(p.met).toBe(false);
    // subs: 900/10 = 90 days, views: 9M/100k = 90 days, hours path slower → views path counts.
    expect(p.etaDays).toBe(90);
  });
  it('has no ETA when nothing grows', () => {
    const p = yppProgress(
      channel({ pace: { subsPerDay: 0, viewsPerDay: 0, hoursPerDay: 0 } }),
      full,
    );
    expect(p.etaDays).toBeNull();
  });
  it('is met when every bar is full (either views or hours)', () => {
    const p = yppProgress(channel({ subs: 1200, views90: 0, watchHours365: 4100 }), full);
    expect(p.met).toBe(true);
    expect(p.etaDays).toBe(0);
  });
  it('counts recent uploads for the expanded gate', () => {
    const exp = yppGates('2026-12-11').find((g) => g.id === 'expanded')!;
    const p = yppProgress(channel({ subs: 600, views90: 4_000_000, uploads90: 2 }), exp);
    expect(p.met).toBe(false);
  });
});

describe('rowsFromReport', () => {
  it('turns an Analytics result table into records', () => {
    const json = {
      columnHeaders: [{ name: 'video' }, { name: 'views' }],
      rows: [
        ['a', 10],
        ['b', 3],
      ],
    };
    expect(rowsFromReport(json)).toEqual([
      { video: 'a', views: 10 },
      { video: 'b', views: 3 },
    ]);
  });
  it('is empty for no rows or bad input', () => {
    expect(rowsFromReport({ columnHeaders: [{ name: 'views' }] })).toEqual([]);
    expect(rowsFromReport(null)).toEqual([]);
  });
});

describe('analyzeVideos', () => {
  it('says it is too early with few mature videos', () => {
    const a = analyzeVideos([video(), video({ ageDays: 1 })]);
    expect(a.findings[0]).toMatch(/아직/);
  });
  it('compares formats and flags weak retention', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `s${i}`, views: 3000, avgViewPct: 50 })),
      ...[1, 2, 3].map((i) => video({ id: `c${i}`, format: 'card', views: 1000, avgViewPct: 50 })),
    ];
    const a = analyzeVideos(vids);
    expect(a.byFormat.find((f) => f.format === 'story')?.medianViews).toBe(3000);
    expect(a.findings.join('\n')).toMatch(/썰.*이슈 정리.*3(\.0)?배/);
    expect(a.findings.join('\n')).toMatch(/지속률/);
    expect(a.best[0]?.id).toMatch(/^s/);
  });
  it('uses the right particle after the format name (#552: "이슈 정리이")', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `c${i}`, format: 'card', views: 3000 })),
      ...[1, 2, 3].map((i) => video({ id: `s${i}`, views: 1000 })),
    ];
    expect(analyzeVideos(vids).findings.join('\n')).toMatch(/이슈 정리가 썰보다/);
  });
  it('picks 이/가 by the last sound', () => {
    expect(['썰', '만화 썰', 'TOP3', '이슈 정리', 'TOP2'].map(subjectParticle)).toEqual([
      '이',
      '이',
      '이',
      '가',
      '가',
    ]);
  });
  it('flags reels YouTube never served and keeps them out of the comparison (#552)', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `c${i}`, format: 'card', views: 900 })),
      ...[1, 2, 3].map((i) => video({ id: `s${i}`, views: 700 })),
      video({ id: 'dead', title: '단톡방이 300개', views: 1 }),
      video({ id: 'fresh0', title: '어제 올린 것', ageDays: 1, views: 0 }),
      video({ id: 'today', title: '방금 올린 것', ageDays: 0, views: 0 }),
    ];
    const a = analyzeVideos(vids);
    const text = a.findings.join('\n');
    expect(text).toMatch(/노출.*2개/);
    expect(text).toMatch(/단톡방이 300개/);
    expect(text).toMatch(/어제 올린 것/);
    expect(text).not.toMatch(/방금 올린 것/);
    expect(a.byFormat.find((f) => f.format === 'story')).toMatchObject({
      count: 3,
      medianViews: 700,
    });
    expect(text).not.toMatch(/배예요/);
    expect(a.worst.map((v) => v.id)).not.toContain('dead');
  });
  it('judges "never served" against the channel, not a fixed 1 view (#554: 2 views while others get 500+)', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `c${i}`, format: 'card', views: 900 })),
      ...[1, 2, 3].map((i) => video({ id: `s${i}`, views: 500 })),
      video({ id: 'two', title: '혼자 여행 간 아내', views: 2 }),
      video({ id: 'low', title: '조금 덜 본 것', views: 60 }),
    ];
    const a = analyzeVideos(vids);
    const text = a.findings.join('\n');
    expect(text).toMatch(/노출.*1개/);
    expect(text).toMatch(/혼자 여행 간 아내/);
    expect(text).not.toMatch(/조금 덜 본 것.*비교에서는/);
    expect(a.worst.map((v) => v.id)).not.toContain('two');
    expect(a.worst.map((v) => v.id)).toContain('low');
  });
  it('tells reels uploaded right next to another apart from unexplained ones (#673, #656)', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `c${i}`, format: 'card', views: 900 })),
      video({ id: 'a', title: '먼저 올린 것', views: 800, uploadedAt: '2026-12-18T10:11:51Z' }),
      video({ id: 'b', title: '붙여 올린 것', views: 0, uploadedAt: '2026-12-18T10:12:45Z' }),
      video({ id: 'c', title: '한 시간 반 뒤', views: 0, uploadedAt: '2026-12-18T11:41:00Z' }),
      video({ id: 'd', title: '혼자 올린 것', views: 0, uploadedAt: '2026-12-18T23:11:57Z' }),
    ];
    const text = analyzeVideos(vids).findings.join('\n');
    expect(text).toMatch(/노출.*3개/);
    expect(text).toMatch(/2시간 안에 붙여 올린 것 2개/);
    expect(text).toMatch(/원인 모를 것 1개: 「혼자 올린 것」.*스튜디오/);
    expect(text).not.toMatch(/「붙여 올린 것」.*스튜디오/);
  });
  it('names a reel still at 0 views six hours after upload, before the day is over (#992)', () => {
    const now = new Date('2026-12-29T06:00:00Z');
    const at = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
    const early = (over: Partial<VideoPerf>) =>
      analyzeVideos(
        [video({ ageDays: 0, title: '아침 편', views: 0, ...over })],
        now,
      ).findings.filter((f) => f.includes('6시간'));
    expect(early({ uploadedAt: at(6) })).toEqual([
      '올린 지 6시간이 넘도록 조회 0회예요: 「아침 편」. 올린 시각과 스튜디오 제한 표시를 봐요 (#992).',
    ]);
    expect(early({ uploadedAt: at(5.9) })).toEqual([]);
    expect(early({ uploadedAt: at(7), views: 1 })).toEqual([]);
    expect(early({})).toEqual([]);
    // From a day on the ordinary unserved finding covers it, so it is not said twice.
    expect(early({ uploadedAt: at(30), ageDays: 1 })).toEqual([]);
  });

  it('asks for no studio check when every unserved reel was uploaded back to back', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `c${i}`, format: 'card', views: 900 })),
      video({ id: 'a', views: 800, uploadedAt: '2026-12-18T10:11:51Z' }),
      video({ id: 'b', title: '붙여 올린 것', views: 0, uploadedAt: '2026-12-18T10:12:45Z' }),
    ];
    const text = analyzeVideos(vids).findings.join('\n');
    expect(text).toMatch(/노출.*1개/);
    expect(text).not.toMatch(/스튜디오/);
  });
  it('still counts 1 view as never served on a quiet channel', () => {
    const vids = [
      ...[1, 2, 3].map((i) => video({ id: `s${i}`, views: 20 })),
      video({ id: 'one', title: '한 번 본 것', views: 1 }),
      video({ id: 'three', title: '세 번 본 것', views: 3 }),
    ];
    const text = analyzeVideos(vids).findings.join('\n');
    expect(text).toMatch(/한 번 본 것/);
    expect(text).not.toMatch(/세 번 본 것/);
  });
});

describe('readStrategy', () => {
  it('accepts a valid strategy and normalizes the format mix', () => {
    const s = readStrategy({ perDay: 2, formats: { story: 2, card: 1, top3: 1 }, log: [] });
    expect(s.errors).toEqual([]);
    expect(s.strategy.perDay).toBe(2);
    expect(s.strategy.formats.story).toBeCloseTo(0.5);
  });
  it('caps the cadence (repetitive-content policy) and falls back on bad input', () => {
    const s = readStrategy({ perDay: 9, formats: { story: -1 } });
    expect(s.strategy.perDay).toBe(1);
    expect(s.errors.length).toBeGreaterThan(0);
    expect(readStrategy('x').strategy.perDay).toBe(1);
  });
});

describe('appendHistory', () => {
  it('keeps one entry per day, newest last, at most 400', () => {
    const h = appendHistory(
      [
        { date: '2026-12-10', subs: 1, views: 1, views90: 1 },
        { date: '2026-12-11', subs: 2, views: 2, views90: 2 },
      ],
      { date: '2026-12-11', subs: 3, views: 3, views90: 3 },
    );
    expect(h).toHaveLength(2);
    expect(h.at(-1)?.subs).toBe(3);
    const long = Array.from({ length: 450 }, (_, i) => ({
      date: `d${String(i).padStart(3, '0')}`,
      subs: i,
      views: i,
      views90: i,
    }));
    expect(appendHistory(long, { date: 'z', subs: 0, views: 0, views90: 0 })).toHaveLength(400);
  });
});

describe('reportMarkdown', () => {
  it('writes a short Korean summary with progress and findings', () => {
    const md = reportMarkdown({
      updatedAt: '2026-12-11',
      channel: channel(),
      ypp: yppGates('2026-12-11').map((g) => yppProgress(channel(), g)),
      findings: ['아직 판단하기 일러요'],
    });
    expect(md).toContain('구독자 100');
    expect(md).toMatch(/광고 수익.*10%/);
    expect(md).toContain('아직 판단하기 일러요');
  });
});

describe('decide (#423)', () => {
  it('parses a weekly decision from the command line', () => {
    const d = parseDecide([
      '--per-day',
      '2',
      '--formats',
      'story=0.6,card=0.3,top3=0.1',
      '--experiment',
      '훅을 질문형으로',
      '--decision',
      '하루 2개',
      '--why',
      '지속률 90%',
    ]);
    expect(d).toEqual({
      perDay: 2,
      formats: { story: 0.6, card: 0.3, top3: 0.1, toon: 0, life: 0, sim: 0 },
      experiments: ['훅을 질문형으로'],
      decision: '하루 2개',
      why: '지속률 90%',
    });
  });
  it('needs a decision and a reason, and rejects unknown formats', () => {
    expect(() => parseDecide(['--per-day', '1'])).toThrow(/decision/);
    expect(() => parseDecide(['--formats', 'vlog=1', '--decision', 'x', '--why', 'y'])).toThrow(
      /형식/,
    );
  });
  it('applies it, keeping what was not given and logging the date', () => {
    const next = applyDecision(
      DEFAULT_STRATEGY,
      { decision: '유지', why: '데이터 부족' },
      '2026-12-14',
    );
    expect(next.perDay).toBe(DEFAULT_STRATEGY.perDay);
    expect(next.formats).toEqual(DEFAULT_STRATEGY.formats);
    expect(next.log.at(-1)).toEqual({ date: '2026-12-14', decision: '유지', why: '데이터 부족' });
    const two = applyDecision(DEFAULT_STRATEGY, { perDay: 5, decision: 'a', why: 'b' }, 'd');
    expect(two.perDay).toBe(3);
  });
});

describe('live counts (#430: hq showed 0 while YouTube said 580)', () => {
  it('takes the larger of Analytics (2-3 days late) and Data API live counts per video', async () => {
    const { withLive } = await import('./ops.ts');
    const v = withLive(
      { views: 0, likes: 0, comments: 0, avgViewPct: 0 },
      { views: 580, likes: 2, comments: 0 },
    );
    expect(v).toEqual({ views: 580, likes: 2, comments: 0, avgViewPct: 0 });
    expect(
      withLive({ views: 900, likes: 5, comments: 1 }, { views: 880, likes: 6, comments: 1 }),
    ).toEqual({
      views: 900,
      likes: 6,
      comments: 1,
    });
  });

  it('fills channel views and pace from live video totals when Analytics is still empty', async () => {
    const { liveChannel } = await import('./ops.ts');
    const c = liveChannel(
      {
        date: '2026-12-11',
        subs: 0,
        uploads90: 2,
        views90: 0,
        watchHours365: 0,
        pace: { subsPerDay: 0, viewsPerDay: 0, hoursPerDay: 0 },
      },
      [
        { views: 580, publishedAt: '2026-12-10' },
        { views: 2, publishedAt: '2026-12-10' },
      ],
    );
    expect(c.views90).toBe(582);
    // Channel is 2 days old (12-10..12-11): 582 / 2.
    expect(c.pace.viewsPerDay).toBe(291);
  });

  it('keeps Analytics numbers when they are already larger', async () => {
    const { liveChannel } = await import('./ops.ts');
    const base = {
      date: '2027-03-01',
      subs: 10,
      uploads90: 30,
      views90: 50_000,
      watchHours365: 3,
      pace: { subsPerDay: 1, viewsPerDay: 600, hoursPerDay: 0.1 },
    };
    expect(liveChannel(base, [{ views: 100, publishedAt: '2027-02-28' }])).toEqual(base);
  });
});

describe('viewerOnly (#534)', () => {
  const v = { id: 'x', comments: 3 };
  it('uses the viewer count from the comment list', () => {
    expect(viewerOnly(v, { x: 1 }, true, true).comments).toBe(1);
    expect(viewerOnly(v, { x: 1 }, false, true).comments).toBe(1);
  });
  it('a video missing from a complete list has no viewer comments', () => {
    expect(viewerOnly(v, {}, true, true).comments).toBe(0);
  });
  it('without the list, drops our own first comment from the raw count', () => {
    expect(viewerOnly(v, null, false, true).comments).toBe(2);
    expect(viewerOnly(v, {}, false, false).comments).toBe(3);
    expect(viewerOnly({ id: 'y', comments: 0 }, null, false, true).comments).toBe(0);
  });
});

describe('findings only talk about formats we still make (#1133)', () => {
  const many = (n: number, over: Partial<VideoPerf>) =>
    Array.from({ length: n }, () => video(over));
  const old = many(6, { format: 'story', views: 400, engaged: 80, counted: 400, comments: 0 });
  const life = many(5, { format: 'life', views: 1600, engaged: 880, counted: 1600, comments: 10 });
  const active = { card: 0, story: 0, top3: 0, toon: 0, life: 0.67, sim: 0.33 };
  const text = (vids: VideoPerf[], formats?: typeof active) =>
    analyzeVideos(vids, new Date(), formats).findings.join('\n');

  it('does not ask to move share away from a format already at 0%', () => {
    expect(text([...old, ...life])).toMatch(/비중을 늘려요/);
    expect(text([...old, ...life], active)).not.toMatch(/비중을 늘려요/);
  });
  it('judges the stayed share on current formats only', () => {
    expect(text([...old, ...life])).toMatch(/본 사람 비율/);
    expect(text([...old, ...life], active)).not.toMatch(/본 사람 비율/);
  });
  it('waits for data when the current formats have too few mature videos', () => {
    expect(text([...old, life[0]!], active)).toMatch(/영상이 1개라 판단하기 일러요/);
  });
  it('still compares two current formats and keeps old ones in the table', () => {
    const vids = [...old, ...life, ...many(3, { format: 'sim', views: 300 })];
    expect(text(vids, active)).toMatch(/실화 인물이 숫자 시뮬레이션보다 조회 5\.3배/);
    expect(analyzeVideos(vids, new Date(), active).byFormat.map((f) => f.format)).toContain(
      'story',
    );
  });
});
