/**
 * Every long video of one channel, failures included (#1108): search only shows what did well.
 *   pnpm -s channel:census "궁금한 건축,신비한 건축사전"
 * A name costs 100 quota units (search), a handle (@…) or channel id 1. Up to 100 uploads each.
 */
import { isoSeconds } from '../long/bench.ts';
import { censusText } from '../topic-odds.ts';
import { get } from './long-bench.ts';
import { accessToken } from './youtube-io.ts';

const names = (process.argv[2] ?? '')
  .split(',')
  .map((n) => n.trim())
  .filter(Boolean)
  .slice(0, 8);
if (!names.length) throw new Error('쓰는 법: pnpm -s channel:census "채널 이름,@핸들"');
const LONG = 200; // seconds: 3분 20초
const token = await accessToken();

async function find(name: string) {
  const part = 'snippet,statistics,contentDetails';
  if (name.startsWith('@')) return get(token, 'channels', { part, forHandle: name });
  if (/^UC[\w-]{22}$/.test(name)) return get(token, 'channels', { part, id: name });
  const hits = await get(token, 'search', {
    part: 'snippet',
    q: name,
    type: 'channel',
    maxResults: '5',
  });
  const items = hits.items ?? [];
  const hit = items.find((i) => i.snippet.title === name);
  if (!hit) {
    const seen = items.map((i) => i.snippet.title).join(', ');
    throw new Error(`이름이 똑같은 채널이 없어요 (비슷한 이름: ${seen || '없음'})`);
  }
  return get(token, 'channels', { part, id: String(hit.snippet.channelId) });
}

async function uploads(playlistId: string): Promise<string[]> {
  const ids: string[] = [];
  let pageToken = '';
  for (let page = 0; page < 2; page++) {
    const list = await get(token, 'playlistItems', {
      part: 'contentDetails',
      playlistId,
      maxResults: '50',
      ...(pageToken && { pageToken }),
    });
    ids.push(...(list.items ?? []).map((i) => String(i.contentDetails.videoId)));
    pageToken = String((list as { nextPageToken?: string }).nextPageToken ?? '');
    if (!pageToken) break;
  }
  return ids;
}

async function census(name: string): Promise<string> {
  const channel = (await find(name)).items?.[0];
  if (!channel) return `## ${name}: 못 찾았어요`;
  const ids = await uploads(channel.contentDetails.relatedPlaylists.uploads);
  const parts = await Promise.all(
    [ids.slice(0, 50), ids.slice(50)]
      .filter((p) => p.length)
      .map((p) =>
        get(token, 'videos', { part: 'snippet,statistics,contentDetails', id: p.join(',') }),
      ),
  );
  const videos = parts
    .flatMap((r) => r.items ?? [])
    .filter((v) => isoSeconds(v.contentDetails.duration) > LONG)
    .map((v) => ({
      channelId: String(channel.id),
      id: String(v.id),
      title: String(v.snippet.title),
      views: Number(v.statistics.viewCount ?? 0),
      day: String(v.snippet.publishedAt).slice(0, 10),
      minutes: Math.round(isoSeconds(v.contentDetails.duration) / 60),
    }));
  return censusText(name, String(channel.statistics.subscriberCount ?? '?'), videos);
}

for (const done of await Promise.allSettled(names.map(census)))
  console.log(done.status === 'fulfilled' ? done.value : `## ${String(done.reason)}`);
