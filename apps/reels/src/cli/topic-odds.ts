/**
 * What a subject usually gets on channels with 10k subscribers or fewer (#971):
 *   pnpm -s topic:odds "김춘추,의자왕"
 * Searches newest first, then counts every upload (2~45 days old) of the channels found, so the
 * failures are in the sample too. 200 quota units per word (up to 5) plus about 200; seconds.
 */
import { isoSeconds } from '../long/bench.ts';
import { examples, isHistory, odds, oddsLine, sameChannel } from '../topic-odds.ts';
import { get } from './long-bench.ts';
import { accessToken } from './youtube-io.ts';

const words = (process.argv[2] ?? '')
  .split(',')
  .map((w) => w.trim())
  .filter(Boolean)
  .slice(0, 5);
if (!words.length) throw new Error('쓰는 법: pnpm -s topic:odds "김춘추,의자왕"');
const DAY = 86400_000;
const token = await accessToken();
const pages = (ids: string[]) =>
  Array.from({ length: Math.ceil(ids.length / 50) }, (_, i) =>
    ids.slice(i * 50, i * 50 + 50).join(','),
  );

const found = await Promise.all(
  words.flatMap((q) =>
    ['short', 'medium'].map((videoDuration) =>
      get(token, 'search', {
        part: 'snippet',
        q,
        type: 'video',
        order: 'date',
        regionCode: 'KR',
        relevanceLanguage: 'ko',
        videoDuration,
        publishedAfter: new Date(Date.now() - 30 * DAY).toISOString(),
        maxResults: '50',
      }),
    ),
  ),
);
const ids = [
  ...new Set(found.flatMap((r) => (r.items ?? []).map((i) => String(i.snippet.channelId)))),
];
const channels = (
  await Promise.all(
    pages(ids).map((id) => get(token, 'channels', { part: 'statistics,contentDetails', id })),
  )
)
  .flatMap((r) => r.items ?? [])
  .filter((c) => Number(c.statistics.subscriberCount ?? 0) <= 10_000);

let missed = 0;
const videos = (
  await Promise.all(
    channels.map(async (c) => {
      try {
        const list = await get(token, 'playlistItems', {
          part: 'contentDetails',
          playlistId: c.contentDetails.relatedPlaylists.uploads,
          maxResults: '50',
        });
        const id = (list.items ?? []).map((i) => i.contentDetails.videoId).join(',');
        return (await get(token, 'videos', { part: 'snippet,contentDetails,statistics', id }))
          .items;
      } catch {
        missed++; // a channel with no uploads list; said below, not hidden
        return [];
      }
    }),
  )
)
  .flatMap((l) => l ?? [])
  .map((v) => ({
    channelId: String(v.snippet.channelId),
    title: String(v.snippet.title),
    views: Number(v.statistics.viewCount ?? 0),
    seconds: isoSeconds(v.contentDetails.duration),
    age: (Date.now() - Date.parse(v.snippet.publishedAt)) / DAY,
  }))
  .filter((v) => v.age > 2 && v.age < 45);

console.log(`작은 채널 ${channels.length}곳${missed ? ` (${missed}곳은 못 읽음)` : ''}`);
for (const [name, min, max] of [
  ['쇼츠', 0, 180],
  ['롱폼 4~25분', 240, 1500],
] as const) {
  const some = videos.filter((v) => v.seconds >= min && v.seconds <= max);
  console.log(`\n${name}`);
  for (const w of words) {
    const on = some.filter((v) => isHistory(v.title));
    const { up, down } = sameChannel(some, w);
    console.log(`  ${oddsLine(w, odds(some, w))}`);
    for (const [where, list] of Object.entries(examples(some, w)))
      for (const x of list)
        console.log(
          `    ${where === 'top' ? '위' : '중간'} ${x.views.toLocaleString('en-US')}회 「${x.title.slice(0, 60)}」`,
        );
    console.log(`    ${oddsLine('우리 같은 실제 기록 편만', odds(on, w))}`);
    if (up + down)
      console.log(`    같은 채널 안에서 이 말이 있는 쪽이 높은 곳 ${up}, 낮은 곳 ${down}`);
  }
  console.log(`  ${oddsLine('같은 채널의 다른 주제', odds(some, words, true))}`);
}
