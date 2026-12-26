import { episodeId, teaserId } from './teaser.ts';

/** Below this many analysed views one viewer moves the retention by over a point. */
const ENOUGH_VIEWS = 100;
const HOUR = 3600_000;

export interface Counted {
  views: number | null;
  at: number | null;
}
export interface Watch {
  views: number;
  pct: number;
  seconds: number;
  at30: number | null;
}
export interface EpisodeNumbers {
  name: string;
  now: number;
  long: Counted;
  teaser: Counted | null;
  /** Null while YouTube Analytics (2-3 days late) has nothing. */
  watch: Watch | null;
  sources: [string, number][];
}

/** The uploaded video and its teaser, from the episode notes; null while it is not online. */
export function episodeLinks(notes: string): { long: string; teaser: string | null } | null {
  const long = episodeId(notes);
  return long ? { long, teaser: teaserId(notes) } : null;
}

/** When each video went up, from playlistItems. */
export function publishedAt(items: unknown[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of items) {
    const d = (i as { contentDetails?: { videoId?: string; videoPublishedAt?: string } } | null)
      ?.contentDetails;
    const at = Date.parse(d?.videoPublishedAt ?? '');
    if (d?.videoId && Number.isFinite(at)) out.set(d.videoId, at);
  }
  return out;
}

/** The share still watching at `second`, from [elapsedVideoTimeRatio, audienceWatchRatio] rows. */
export function watchedAt(rows: number[][], length: number, second: number): number | null {
  if (!length) return null;
  return rows.find(([ratio]) => ratio! * length >= second)?.[1] ?? null;
}

const counted = (label: string, c: Counted, now: number) =>
  `${label} 조회 ${c.views === null ? '모름' : c.views.toLocaleString('en-US')}` +
  (c.at === null ? '' : ` (올린 지 ${Math.floor((now - c.at) / HOUR)}시간)`);

export function episodeReport(e: EpisodeNumbers): string {
  const lines = [`### ${e.name}`, `- ${counted('롱폼', e.long, e.now)}`];
  if (e.teaser) lines.push(`- ${counted('예고', e.teaser, e.now)}`);
  if (!e.watch) {
    lines.push('- 분석은 아직 없음 (유튜브가 2~3일 늦게 줘요)');
    return lines.join('\n');
  }
  const { views, pct, seconds, at30 } = e.watch;
  lines.push(
    `- 평균 시청 지속률 ${Math.round(pct)}% (${seconds}초)` +
      (at30 === null ? '' : ` · 30초 시점 ${Math.round(at30 * 100)}%`) +
      ` · 분석된 조회 ${views}`,
  );
  if (e.sources.length)
    lines.push(
      `- 유입: ${[...e.sources]
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => `${k} ${v}`)
        .join(' · ')}`,
    );
  if (views < ENOUGH_VIEWS)
    lines.push(`- 분석된 조회가 ${ENOUGH_VIEWS}회보다 적어 지속률로 형식을 판단하지 않아요`);
  return lines.join('\n');
}
