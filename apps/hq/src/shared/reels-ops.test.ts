import { describe, expect, it } from 'vitest';
import { etaLabel, OPS_TAG, opsAssetUrl, toChannelOps, withStrategy } from './reels-ops.ts';

const raw = {
  updatedAt: '2026-12-11',
  channel: {
    date: '2026-12-11',
    subs: 120,
    uploads90: 4,
    views90: 250000,
    watchHours365: 300,
    pace: { subsPerDay: 2.5, viewsPerDay: 9000, hoursPerDay: 1 },
  },
  ypp: [
    {
      gate: 'expanded',
      label: '팬 후원·쇼핑',
      subs: 0.24,
      views: 0.08,
      hours: 0.1,
      met: false,
      etaDays: 152,
    },
    {
      gate: 'full',
      label: '광고 수익',
      subs: 0.12,
      views: 0.025,
      hours: 0.075,
      met: false,
      etaDays: null,
    },
  ],
  findings: ['아직 판단하기 일러요', 42],
  byFormat: [{ format: 'story', count: 3, medianViews: 900, medianViewPct: 81 }],
  videos: [],
  strategy: {
    perDay: 1,
    formats: { story: 0.5, card: 0.35, top3: 0.15 },
    experiments: ['썰 위주'],
    last: { date: '2026-12-11', decision: '하루 1개', why: '데이터 0' },
  },
  history: [{ date: '2026-12-11', subs: 120, views: 1, views90: 1 }],
};

describe('toChannelOps (#423)', () => {
  it('keeps every video past a hundred, since the totals add them up (#730)', () => {
    const videos = Array.from({ length: 130 }, (_, i) => ({
      id: `video-${i}`,
      tag: 'reels/20261214-0830-story',
      views: 10,
    }));
    const ops = toChannelOps({ ...raw, videos })!;
    expect(ops.videos.reduce((sum, v) => sum + v.views, 0)).toBe(1300);
  });

  it('keeps the parts hq shows', () => {
    const ops = toChannelOps(raw)!;
    expect(ops.subs).toBe(120);
    expect(ops.views90).toBe(250000);
    expect(ops.gates.map((g) => g.label)).toEqual(['팬 후원·쇼핑', '광고 수익']);
    expect(ops.gates[1]!.etaDays).toBeNull();
    expect(ops.findings).toEqual(['아직 판단하기 일러요']);
    expect(ops.perDay).toBe(1);
    expect(ops.formats).toEqual([
      { format: 'story', share: 0.5 },
      { format: 'card', share: 0.35 },
      { format: 'top3', share: 0.15 },
    ]);
    expect(ops.last?.decision).toBe('하루 1개');
  });
  it('clamps shares and rejects junk', () => {
    const bad = { ...raw, ypp: [{ ...raw.ypp[0], subs: 7 }] };
    expect(toChannelOps(bad)!.gates[0]!.subs).toBe(1);
    expect(toChannelOps(null)).toBeNull();
    expect(toChannelOps({ channel: 'x' })).toBeNull();
  });
});

describe('opsAssetUrl', () => {
  it('finds ops.json on the reels-ops release', () => {
    const rel = (tag: string, name: string) => ({
      tag_name: tag,
      name: null,
      body: null,
      created_at: '',
      html_url: '',
      assets: [{ name, browser_download_url: `https://github.com/${tag}/${name}`, size: 1 }],
    });
    expect(opsAssetUrl([rel('reels/a', 'ops.json'), rel(OPS_TAG, 'ops.json')])).toBe(
      'https://github.com/reels-ops/ops.json',
    );
    expect(opsAssetUrl([rel('reels/a', 'reel.mp4')])).toBeNull();
  });
});

describe('etaLabel', () => {
  it('says how far monetization is in plain words', () => {
    expect(etaLabel({ met: true, etaDays: 0 })).toBe('조건 충족');
    expect(etaLabel({ met: false, etaDays: null })).toBe('지금 속도로는 아직 멀어요');
    expect(etaLabel({ met: false, etaDays: 12 })).toBe('약 12일 뒤');
    expect(etaLabel({ met: false, etaDays: 400 })).toBe('약 13개월 뒤');
    // #607: "약 932개월 뒤" says nothing useful; past two years it is just far.
    expect(etaLabel({ met: false, etaDays: 730 })).toBe('약 24개월 뒤');
    expect(etaLabel({ met: false, etaDays: 27972 })).toBe('지금 속도로는 아직 멀어요');
  });
});

describe('report data (#321)', () => {
  const vid = (over: Record<string, unknown> = {}) => ({
    id: '1f5Plv8-VAw',
    tag: 'reels/20261211-0811-card',
    title: '생굴',
    format: 'card',
    publishedAt: '2026-12-10',
    ageDays: 0,
    views: 580,
    likes: 2,
    comments: 1,
    shares: 0,
    avgViewPct: 71.5,
    avgViewSec: 20,
    subsGained: 0,
    ...over,
  });

  it('keeps per-video numbers, most viewed first, and drops junk', () => {
    const ops = toChannelOps({
      ...raw,
      videos: [vid({ id: 'MZFiAlIUhAM', views: 2 }), vid(), { id: 1 }, vid({ id: 'bad id"' })],
    });
    expect(ops?.videos.map((v) => [v.id, v.views, v.comments, v.avgViewPct])).toEqual([
      ['1f5Plv8-VAw', 580, 1, 71.5],
      ['MZFiAlIUhAM', 2, 1, 71.5],
    ]);
  });

  it('takes the fresher plan and the decision log from strategy.json', () => {
    const ops = toChannelOps(raw)!;
    const merged = withStrategy(ops, {
      perDay: 3,
      formats: { story: 0.45, card: 0.35, top3: 0.2 },
      experiments: ['첫 2주는 하루 3개'],
      log: [
        { date: '2026-12-11', decision: '하루 1개, 썰 중심', why: '데이터 0' },
        { date: '2026-12-11', decision: '하루 3개로', why: '너무 느림' },
        { bad: true },
      ],
    });
    expect(merged.perDay).toBe(3);
    expect(merged.formats[0]).toEqual({ format: 'story', share: 0.45 });
    expect(merged.experiments).toEqual(['첫 2주는 하루 3개']);
    expect(merged.log.map((l) => l.decision)).toEqual(['하루 3개로', '하루 1개, 썰 중심']);
    expect(merged.last?.decision).toBe('하루 3개로');
    expect(withStrategy(ops, null)).toEqual(ops);
    expect(withStrategy(ops, { perDay: 'x' }).perDay).toBe(ops.perDay);
  });
});
