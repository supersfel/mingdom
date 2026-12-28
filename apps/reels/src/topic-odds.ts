import { median } from './shorts-bench.ts';

/**
 * What a subject usually gets on small channels (#971). Searching by view count only shows the
 * winners: 김춘추 롱폼 looked like 98,163 that way and is 148 when every upload is counted.
 */
export interface OddsVideo {
  channelId: string;
  title: string;
  views: number;
}
export interface Odds {
  count: number;
  channels: number;
  median: number;
  /** Videos past HIT views. */
  hits: number;
}

export const HIT = 10_000;
const FEW = 20;

/** Counts videos whose title has any of the words, or with `rest`, none of them. */
export function odds(videos: OddsVideo[], words: string | string[], rest = false): Odds {
  const list = [words].flat();
  const on = videos.filter((v) => list.some((w) => v.title.includes(w)) !== rest);
  return {
    count: on.length,
    channels: new Set(on.map((v) => v.channelId)).size,
    median: on.length ? median(on.map((v) => v.views)) : 0,
    hits: on.filter((v) => v.views >= HIT).length,
  };
}

export const oddsLine = (name: string, o: Odds): string =>
  o.count === 0
    ? `${name}: 0편`
    : `${name}: ${o.count}편(${o.channels}채널) · 중앙값 ${Math.round(o.median).toLocaleString('en-US')}회 · ` +
      `1만 회 넘음 ${Math.round((100 * o.hits) / o.count)}%${o.count < FEW ? ' (편이 적어 참고만)' : ''}`;
