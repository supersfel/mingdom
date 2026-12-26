/**
 * How every uploaded long video does (#883): live views of it and its teaser, then retention and
 * traffic sources once YouTube Analytics has them. Read-only.
 *   pnpm --filter reels long:stats
 */
import { readdir, readFile } from 'node:fs/promises';
import { kstDay } from '../recent.ts';
import { episodeLinks, episodeReport, publishedAt, watchedAt, type Watch } from '../long/stats.ts';
import { statsFromApi } from '../youtube.ts';
import {
  accessToken,
  analyticsReport,
  myChannelId,
  recentUploads,
  videoStats,
} from './youtube-io.ts';

const DIR = new URL('../../long/', import.meta.url);
/** Before the first ladder video. */
const SINCE = '2026-12-25';

const notes = (await readdir(DIR)).filter((f) => /^\d{8}-.*\.md$/.test(f)).sort();
const episodes = (
  await Promise.all(
    notes.map(async (f) => ({
      name: f.replace(/\.md$/, ''),
      ids: episodeLinks(await readFile(new URL(f, DIR), 'utf8')),
    })),
  )
).flatMap((e) => (e.ids ? [{ name: e.name, ids: e.ids }] : []));

if (!episodes.length) {
  console.log('올린 롱폼이 아직 없어요');
} else {
  const token = await accessToken();
  const now = Date.now();
  const report = async (id: string, params: Record<string, string>) =>
    ((
      (await analyticsReport(token, {
        startDate: SINCE,
        endDate: kstDay(now),
        filters: `video==${id}`,
        ...params,
      })) as { rows?: unknown[][] }
    ).rows ?? []) as (string | number)[][];
  const [live, uploads] = await Promise.all([
    videoStats(
      token,
      episodes.flatMap((e) => [e.ids.long, e.ids.teaser].filter((x) => x !== null)),
    ).then(statsFromApi),
    myChannelId(token)
      .then((id) => recentUploads(token, id))
      .then(publishedAt),
  ]);
  const count = (id: string) => ({
    views: live[id]?.views ?? null,
    at: uploads.get(id) ?? null,
  });
  const reports = await Promise.all(
    episodes.map(async ({ name, ids }) => {
      const [base, curve, sources] = await Promise.all([
        report(ids.long, { metrics: 'views,averageViewPercentage,averageViewDuration' }),
        report(ids.long, { dimensions: 'elapsedVideoTimeRatio', metrics: 'audienceWatchRatio' }),
        report(ids.long, { dimensions: 'insightTrafficSourceType', metrics: 'views' }),
      ]);
      const [views, pct, seconds] = (base[0] ?? []).map(Number);
      const watch: Watch | null = views
        ? {
            views,
            pct: pct!,
            seconds: seconds!,
            // Length = average seconds ÷ average share; close enough for a 1% curve.
            at30: watchedAt(curve as number[][], pct ? (seconds! * 100) / pct : 0, 30),
          }
        : null;
      return episodeReport({
        name,
        now,
        long: count(ids.long),
        teaser: ids.teaser ? count(ids.teaser) : null,
        watch,
        sources: sources as [string, number][],
      });
    }),
  );
  console.log(reports.join('\n\n'));
}
