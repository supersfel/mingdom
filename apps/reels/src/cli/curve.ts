/**
 * Where viewers leave the real-person Shorts, before and after each change (#932). Read-only;
 * run ops:report first, the video list comes from its ops.json.
 *   pnpm -s curve
 */
import { readFile } from 'node:fs/promises';
import { curveReport, type Change } from '../curve.ts';
import { kstDay } from '../recent.ts';
import { accessToken, analyticsReport } from './youtube-io.ts';

/** Experiments still open in reels-style; drop one when it is decided. */
const CHANGES: Change[] = [
  { name: '첫 1초 움직임 (#847)', at: '2026-12-26T09:00:00Z' },
  { name: '앞 15초 움직임 (#877)', at: '2026-12-27T03:00:00Z' },
  { name: '사건으로 시작해 답으로 끝내기 (#937)', at: '2026-12-29T00:00:00Z' },
  { name: '한 줄에 사진 두 장 (#940)', at: '2026-12-30T15:00:00Z' },
];
/** The first real-person Short. */
const SINCE = '2026-12-23';
/** Newest videos to read, so the run stays quick as the channel grows. */
const NEWEST = 30;

interface Listed {
  id: string;
  title: string;
  format: string;
  uploadedAt: string;
  engaged?: number;
  counted?: number;
}
const ops = JSON.parse(
  await readFile(new URL('../../out/ops/ops.json', import.meta.url), 'utf8'),
) as { videos: Listed[] };
const life = ops.videos
  .filter((v) => v.format === 'life')
  .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
  .slice(0, NEWEST);
const token = await accessToken();
const videos = await Promise.all(
  life.map(async (v) => {
    // Nothing counted yet means no curve either.
    if (!v.counted) return { ...v, rows: [] };
    const { rows = [] } = (await analyticsReport(token, {
      startDate: SINCE,
      endDate: kstDay(Date.now()),
      dimensions: 'elapsedVideoTimeRatio',
      metrics: 'audienceWatchRatio,relativeRetentionPerformance',
      filters: `video==${v.id}`,
    })) as { rows?: number[][] };
    return { ...v, rows };
  }),
);
console.log(curveReport(videos, CHANGES));
