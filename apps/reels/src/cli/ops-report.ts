// Daily channel snapshot for running the reels channel as a business (#423):
//   pnpm --filter reels ops:report
// Reads my channel's numbers (Data + Analytics API, read-only, a few quota units), works out
// monetization progress and what works across reels, and keeps it as `ops.json` on the
// `reels-ops` GitHub release (no database). hq and the weekly review read the same file.
import {
  analyzeVideos,
  appendHistory,
  liveChannel,
  viewerOnly,
  withLive,
  reportMarkdown,
  rowsFromReport,
  yppGates,
  yppProgress,
  type ChannelMetrics,
  type VideoPerf,
} from '../ops.ts';
import { kstDay } from '../recent.ts';
import { readMeta } from '../release.ts';
import { viewerComments } from '../replies.ts';
import { readSeeded, readUpload, statsFromApi } from '../youtube.ts';
import { listReleases, loadHistory, strategyToUpdate, writeAsset } from './ops-store.ts';
import {
  accessToken,
  analyticsReport,
  channelStats,
  channelThreads,
  myChannelId,
  videoStats,
} from './youtube-io.ts';

const REEL = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;
const DAY = 86_400_000;

const now = new Date();
const today = kstDay(now.getTime());
const ago = (days: number) => kstDay(now.getTime() - days * DAY);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

interface Release {
  tag_name: string;
  name: string | null;
  body: string | null;
}

const token = await accessToken();
const sum = async (startDate: string, metrics: string) =>
  rowsFromReport(await analyticsReport(token, { startDate, endDate: today, metrics }))[0] ?? {};

const noEngaged = (e: unknown) => {
  console.error(`ops: engaged views unavailable (${String(e)})`);
  return null;
};

const [chan, d90, d365, d28, perVideo, engagedRows, engaged90, releases] = await Promise.all([
  channelStats(token),
  sum(ago(90), 'views'),
  sum(ago(365), 'estimatedMinutesWatched'),
  sum(ago(28), 'views,estimatedMinutesWatched,subscribersGained,subscribersLost'),
  analyticsReport(token, {
    startDate: '2026-01-01',
    endDate: today,
    dimensions: 'video',
    metrics:
      'views,likes,comments,shares,averageViewPercentage,averageViewDuration,subscribersGained',
    sort: '-views',
    maxResults: '200',
  }),
  // Apart from the rest: if YouTube refuses this metric the report still goes out (#749).
  analyticsReport(token, {
    startDate: '2026-01-01',
    endDate: today,
    dimensions: 'video',
    metrics: 'views,engagedViews',
    sort: '-views',
    maxResults: '200',
  }).catch(noEngaged),
  sum(ago(90), 'engagedViews').catch(noEngaged),
  listReleases<Release>(),
]);

const reels = releases
  .filter((r) => REEL.test(r.tag_name))
  .flatMap((r) => {
    const up = readUpload(r.body ?? '');
    return up ? [{ r, up, meta: readMeta(r.body ?? '') }] : [];
  });
const byId = new Map(rowsFromReport(perVideo).map((row) => [String(row.video), row]));
const engagedById = new Map(rowsFromReport(engagedRows).map((row) => [String(row.video), row]));
// Near-real-time counts (Analytics lags 2-3 days, #430). 1 quota unit per 50 videos.
const live = reels.length
  ? statsFromApi(
      await videoStats(
        token,
        reels.map((x) => x.up.youtube),
      ),
    )
  : {};

// Viewer comments only (#534): every reel carries our own first comment. 1 quota unit a page;
// on failure, fall back to the raw count less our seed.
const MAX_PAGES = 20;
const viewers = await (async () => {
  const me = await myChannelId(token);
  const items: unknown[] = [];
  let page: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    const json = (await channelThreads(token, me, page)) as {
      items?: unknown[];
      nextPageToken?: string;
    };
    items.push(...(json.items ?? []));
    page = json.nextPageToken;
    if (!page) return { counts: viewerComments({ items }, me), complete: true };
  }
  return { counts: viewerComments({ items }, me), complete: false };
})().catch((e: unknown) => {
  console.error(`ops: viewer comments unavailable (${String(e)}), using raw counts less our own`);
  return null;
});

const videos: VideoPerf[] = reels.map(({ r, up, meta }) => {
  const row = byId.get(up.youtube) ?? {};
  const kept = engagedById.get(up.youtube);
  const perf = withLive(
    {
      id: up.youtube,
      tag: r.tag_name,
      title: r.name ?? '',
      format: meta?.format ?? 'card',
      publishedAt: kstDay(Date.parse(up.at)),
      uploadedAt: up.at,
      ageDays: Math.floor((now.getTime() - Date.parse(up.at)) / DAY),
      views: num(row.views),
      likes: num(row.likes),
      comments: num(row.comments),
      shares: num(row.shares),
      avgViewPct: num(row.averageViewPercentage),
      avgViewSec: num(row.averageViewDuration),
      subsGained: num(row.subscribersGained),
      ...(kept ? { engaged: num(kept.engagedViews), counted: num(kept.views) } : {}),
    },
    live[up.youtube],
  );
  return viewerOnly(
    perf,
    viewers?.counts ?? null,
    viewers?.complete ?? false,
    readSeeded(r.body ?? ''),
  );
});

const channel: ChannelMetrics = liveChannel(
  {
    date: today,
    subs: chan.subs,
    uploads90: videos.filter((v) => v.publishedAt >= ago(90)).length,
    // Every upload here is a Short, so channel views ≈ Shorts views (YouTube's "qualified" count
    // can be a little lower).
    views90: num(d90.views),
    ...(engaged90 && 'engagedViews' in engaged90 ? { engaged90: num(engaged90.engagedViews) } : {}),
    watchHours365: Math.round(num(d365.estimatedMinutesWatched) / 60),
    pace: {
      subsPerDay: (num(d28.subscribersGained) - num(d28.subscribersLost)) / 28,
      viewsPerDay: num(d28.views) / 28,
      hoursPerDay: num(d28.estimatedMinutesWatched) / 60 / 28,
    },
  },
  videos,
);

const ypp = yppGates(today).map((g) => yppProgress(channel, g));
const strategy = await strategyToUpdate();
const analysis = analyzeVideos(videos, now, strategy.formats);

// Stops here when the previous file cannot be read, so its history is never overwritten (#732).
const history = appendHistory(await loadHistory(), {
  date: today,
  subs: channel.subs,
  views: Math.max(
    chan.views,
    videos.reduce((t, v) => t + v.views, 0),
  ),
  views90: channel.views90,
});

const ops = {
  updatedAt: today,
  channel,
  ypp,
  findings: analysis.findings,
  byFormat: analysis.byFormat,
  videos,
  strategy: {
    perDay: strategy.perDay,
    formats: strategy.formats,
    experiments: strategy.experiments,
    last: strategy.log.at(-1) ?? null,
  },
  history,
};
await writeAsset('ops.json', ops);
console.log(reportMarkdown({ updatedAt: today, channel, ypp, findings: analysis.findings }));
