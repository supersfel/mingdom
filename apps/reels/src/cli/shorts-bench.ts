/**
 * How small channels (50k subscribers or fewer) do with the same subject as our Shorts (#937):
 * popular Shorts of the last three weeks, then the recent uploads of the channels behind them.
 *   pnpm -s shorts:bench ["검색어,검색어"]
 * 100 quota units per query plus a few; a couple of seconds. Writes out/bench/shorts.json.
 * Watch the ones worth copying the method of with scripts/bench/shorts.mjs.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { isoSeconds } from '../long/bench.ts';
import { channelSummary, median, type BenchShort } from '../shorts-bench.ts';
import { get } from './long-bench.ts';
import { accessToken } from './youtube-io.ts';

const QUERIES = [
  '실화 인물 이야기 쇼츠',
  '독립운동가 실화 쇼츠',
  '한국전쟁 영웅 실화',
  '감동 실화 역사 인물',
  '위인 숨겨진 이야기 쇼츠',
  '역사 쇼츠 실존 인물',
];
const SMALL = 50_000;
const MAX_CHANNELS = 12;
const DAYS = 21;

const token = await accessToken();
const inFifties = async (path: string, part: string, ids: string[]) => {
  const pages: string[][] = [];
  for (let i = 0; i < ids.length; i += 50) pages.push(ids.slice(i, i + 50));
  const got = await Promise.all(pages.map((p) => get(token, path, { part, id: p.join(',') })));
  return got.flatMap((r) => r.items ?? []);
};
const shorts = async (ids: string[]): Promise<BenchShort[]> =>
  (await inFifties('videos', 'snippet,contentDetails,statistics', ids)).map((v) => ({
    id: v.id,
    title: v.snippet.title,
    channelId: v.snippet.channelId,
    channel: v.snippet.channelTitle,
    views: Number(v.statistics.viewCount ?? 0),
    seconds: isoSeconds(v.contentDetails.duration),
    publishedAt: v.snippet.publishedAt,
  }));

const found = await Promise.all(
  (process.argv[2]?.split(',') ?? QUERIES).map((q) =>
    get(token, 'search', {
      part: 'id',
      q,
      type: 'video',
      order: 'viewCount',
      regionCode: 'KR',
      relevanceLanguage: 'ko',
      videoDuration: 'short',
      publishedAfter: new Date(Date.now() - DAYS * 86400_000).toISOString(),
      maxResults: '50',
    }),
  ),
);
const ids = [...new Set(found.flatMap((r) => (r.items ?? []).map((i) => String(i.id.videoId))))];
const all = (await shorts(ids)).filter((v) => /[가-힣]/.test(v.title));
const channels = (
  await inFifties('channels', 'snippet,statistics,contentDetails', [
    ...new Set(all.map((v) => v.channelId)),
  ])
).filter((c) => Number(c.statistics.subscriberCount ?? 0) <= SMALL);
const best = (id: string) => Math.max(...all.filter((v) => v.channelId === id).map((v) => v.views));
const summaries = await Promise.all(
  channels
    .sort((a, b) => best(b.id) - best(a.id))
    .slice(0, MAX_CHANNELS)
    .map(async (c) => {
      const list = await get(token, 'playlistItems', {
        part: 'contentDetails',
        playlistId: c.contentDetails.relatedPlaylists.uploads,
        maxResults: '50',
      });
      const uploads = await shorts((list.items ?? []).map((i) => i.contentDetails.videoId));
      const subs = Number(c.statistics.subscriberCount ?? 0);
      return channelSummary(c.snippet.title, subs, uploads, Date.now());
    }),
);
summaries.sort((a, b) => b.median - a.median);
await mkdir('out/bench', { recursive: true });
await writeFile('out/bench/shorts.json', JSON.stringify(summaries, null, 2));
console.log(
  `작은 채널 ${channels.length}곳, 많이 본 ${summaries.length}곳의 채널별 중앙값의 중앙값 ${Math.round(median(summaries.map((s) => s.median)))}회`,
);
for (const s of summaries) {
  console.log(
    `\n${s.channel} · 구독 ${s.subs} · 쇼츠 ${s.count}편 · 중앙값 ${Math.round(s.median)}`,
  );
  for (const v of [...s.best, ...s.worst]) console.log(`  ${v.views} ${v.id} ${v.title}`);
}
