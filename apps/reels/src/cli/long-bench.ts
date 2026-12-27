/**
 * Collects popular Korean knowledge videos (8+ minutes, last 120 days) for the long-form
 * benchmark (#776): writes out/bench/bench.json and prints the summary.
 *   pnpm --filter reels long:bench ["검색어,검색어"]
 * About 100 quota units per query and length (search.list); keep queries few.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chapters, isoSeconds, summarize, titleTraits, type BenchVideo } from '../long/bench.ts';
import { accessToken } from './youtube-io.ts';

const API = 'https://www.googleapis.com/youtube/v3';
const QUERIES = [
  '왜 그럴까',
  '이유',
  '역사 이야기',
  '과학 상식',
  '동물 이야기',
  '음식의 비밀',
  '지리 미스터리',
];

export async function get(token: string, path: string, params: Record<string, string>) {
  const u = new URL(`${API}/${path}`);
  u.search = new URLSearchParams(params).toString();
  const res = await fetch(u, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok)
    throw new Error(`YouTube ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as { items?: any[] };
}

export async function collect(queries = QUERIES): Promise<BenchVideo[]> {
  const token = await accessToken();
  const after = new Date(Date.now() - 120 * 86400_000).toISOString();
  const ids = new Set<string>();
  for (const q of queries)
    for (const videoDuration of ['medium', 'long']) {
      const r = await get(token, 'search', {
        part: 'id',
        q,
        type: 'video',
        order: 'viewCount',
        regionCode: 'KR',
        relevanceLanguage: 'ko',
        videoDuration,
        publishedAfter: after,
        maxResults: '25',
      });
      for (const it of r.items ?? []) if (it.id?.videoId) ids.add(it.id.videoId);
    }
  const videos: any[] = [];
  const all = [...ids];
  for (let i = 0; i < all.length; i += 50) {
    const r = await get(token, 'videos', {
      part: 'snippet,contentDetails,statistics',
      id: all.slice(i, i + 50).join(','),
    });
    videos.push(...(r.items ?? []));
  }
  const chIds = [...new Set(videos.map((v) => v.snippet.channelId))];
  const subs = new Map<string, number>();
  for (let i = 0; i < chIds.length; i += 50) {
    const r = await get(token, 'channels', {
      part: 'statistics',
      id: chIds.slice(i, i + 50).join(','),
    });
    for (const c of r.items ?? []) subs.set(c.id, Number(c.statistics.subscriberCount ?? 0));
  }
  return videos
    .map((v) => ({
      id: v.id,
      title: v.snippet.title,
      channel: v.snippet.channelTitle,
      views: Number(v.statistics.viewCount ?? 0),
      subs: subs.get(v.snippet.channelId) ?? 0,
      seconds: isoSeconds(v.contentDetails.duration),
      publishedAt: v.snippet.publishedAt.slice(0, 10),
      chapters: chapters(v.snippet.description ?? '').length,
      thumb: v.snippet.thumbnails?.high?.url,
      chapterTitles: chapters(v.snippet.description ?? '').map((c) => c.title),
      lang: v.snippet.defaultAudioLanguage ?? v.snippet.defaultLanguage ?? '',
    }))
    .filter((v) => v.seconds >= 8 * 60 && /[가-힣]/.test(v.title))
    .sort((a, b) => b.views - a.views);
}

if (process.argv[1]?.endsWith('long-bench.ts')) {
  const list = await collect(process.argv[2]?.split(','));
  await mkdir('out/bench', { recursive: true });
  await writeFile('out/bench/bench.json', JSON.stringify(list, null, 2));
  const s = summarize(list);
  console.log(
    `영상 ${s.count}편 · 길이 중앙값 ${s.medianMinutes.toFixed(1)}분 · 챕터 중앙값 ${s.medianChapters}`,
  );
  console.log(
    '제목 패턴:',
    s.traits.map((t) => `${t.trait} ${(t.share * 100).toFixed(0)}%`).join(', '),
  );
  for (const v of s.top.slice(0, 40))
    console.log(
      `${v.viewsPerSub.toFixed(1).padStart(7)}x ${String(v.views).padStart(9)} ${(v.seconds / 60).toFixed(0).padStart(3)}분 ch${String(v.chapters).padStart(2)} | ${v.channel} | ${v.title} [${titleTraits(v.title).join(',')}]`,
    );
}
