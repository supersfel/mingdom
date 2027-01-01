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

const SHOWN = 3;

/**
 * Titles behind a word's numbers: the most watched, and the ones around the median. Matching is by
 * letters only, so "정전" also counts 휴전 stories; the titles show whether the number can be used.
 */
export function examples(
  videos: OddsVideo[],
  word: string,
): { top: OddsVideo[]; middle: OddsVideo[] } {
  const on = videos.filter((v) => v.title.includes(word)).sort((a, b) => b.views - a.views);
  const from = Math.max(SHOWN, Math.floor((on.length - SHOWN) / 2));
  return { top: on.slice(0, SHOWN), middle: on.slice(from, from + SHOWN) };
}

const HISTORY = /실제|기록|실화|역사|실존|삼국사기|삼국유사|고려사|실록/;
/** Footage and talk about the show itself: big numbers we cannot get, as we use no scenes (#973). */
const SHOW = /선공개|리뷰|하이라이트|몰아보기|클립|명장면|반응/;

/** The kind of video we make: what the records say, not the show's scenes. */
export const isHistory = (title: string): boolean => HISTORY.test(title) && !SHOW.test(title);

/** Channels with two or more videos on both sides: where the word had the higher median, and lower. */
export function sameChannel(videos: OddsVideo[], word: string): { up: number; down: number } {
  const by = new Map<string, { on: number[]; off: number[] }>();
  for (const v of videos) {
    const c = by.get(v.channelId) ?? { on: [], off: [] };
    (v.title.includes(word) ? c.on : c.off).push(v.views);
    by.set(v.channelId, c);
  }
  const both = [...by.values()].filter((c) => c.on.length > 1 && c.off.length > 1);
  return {
    up: both.filter((c) => median(c.on) > median(c.off)).length,
    down: both.filter((c) => median(c.on) < median(c.off)).length,
  };
}

export interface CensusVideo extends OddsVideo {
  day: string;
  minutes: number;
  /** So the episode can be opened and watched (`scripts/bench/analyze.mjs`). */
  id: string;
}

/** One channel's every long video, best first (#1108). The worst one shows if one hit made it. */
export function censusText(name: string, subscribers: string, videos: CensusVideo[]): string {
  const rows = [...videos].sort((a, b) => b.views - a.views);
  const worst = rows.length ? ` · 가장 낮은 편 ${rows[rows.length - 1]!.views}회` : '';
  const head = `## ${oddsLine(name, odds(rows, ''))} · 구독 ${subscribers}${worst}`;
  return [
    head,
    ...rows.map((v) => `${v.views} | ${v.day} | ${v.minutes}분 | ${v.title} | ${v.id}`),
  ].join('\n');
}
