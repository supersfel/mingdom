// Network and file side of the YouTube upload (#394). Secrets stay outside the repo and are
// never printed: %USERPROFILE%\.mingdom\secrets.env (client) and youtube-token.json (refresh token).
import { readFile, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { replyBody } from '../replies.ts';
import { commentThreadBody, type UploadMetadata } from '../youtube.ts';

const DIR = join(homedir(), '.mingdom');
const TOKEN = join(DIR, 'youtube-token.json');

export async function loadSecrets(): Promise<{ clientId: string; clientSecret: string }> {
  // GitHub Actions (2026-12-12, PC 없이 자동 업로드): repo secrets arrive as env vars.
  const env = process.env;
  if (env.YOUTUBE_CLIENT_ID && env.YOUTUBE_CLIENT_SECRET)
    return { clientId: env.YOUTUBE_CLIENT_ID, clientSecret: env.YOUTUBE_CLIENT_SECRET };
  const text = await readFile(join(DIR, 'secrets.env'), 'utf8').catch(() => '');
  const get = (key: string) =>
    new RegExp(`^${key}=(.*)$`, 'm')
      .exec(text)?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, '') ?? '';
  const clientId = get('YOUTUBE_CLIENT_ID');
  const clientSecret = get('YOUTUBE_CLIENT_SECRET');
  if (!clientId || !clientSecret)
    throw new Error('YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET missing in ~/.mingdom/secrets.env');
  return { clientId, clientSecret };
}

async function tokenCall(params: Record<string, string>): Promise<Record<string, unknown>> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  // Only the error code, never the response (it may hold tokens).
  if (!res.ok) throw new Error(`token request failed: ${res.status} ${String(data.error ?? '')}`);
  return data;
}

export async function exchangeCode(p: {
  clientId: string;
  clientSecret: string;
  code: string;
  redirect: string;
}): Promise<string> {
  const data = await tokenCall({
    client_id: p.clientId,
    client_secret: p.clientSecret,
    code: p.code,
    redirect_uri: p.redirect,
    grant_type: 'authorization_code',
  });
  if (typeof data.refresh_token !== 'string') throw new Error('no refresh token returned');
  return data.refresh_token;
}

export async function saveToken(refreshToken: string): Promise<void> {
  await writeFile(TOKEN, JSON.stringify({ refresh_token: refreshToken }), { mode: 0o600 });
}

/** A short-lived access token from the saved refresh token. */
export async function accessToken(): Promise<string> {
  const { clientId, clientSecret } = await loadSecrets();
  const saved = (
    process.env.YOUTUBE_REFRESH_TOKEN
      ? { refresh_token: process.env.YOUTUBE_REFRESH_TOKEN }
      : JSON.parse(await readFile(TOKEN, 'utf8').catch(() => '{}'))
  ) as { refresh_token?: string };
  if (!saved.refresh_token) throw new Error('not connected: run youtube:auth first');
  const data = await tokenCall({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: saved.refresh_token,
    grant_type: 'refresh_token',
  });
  if (typeof data.access_token !== 'string') throw new Error('no access token returned');
  return data.access_token;
}

/** Resumable upload (videos.insert, the costliest call in the daily quota). Returns the new video id. */
export async function uploadVideo(
  token: string,
  meta: UploadMetadata,
  file: string,
): Promise<string> {
  const size = (await stat(file)).size;
  const start = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json; charset=UTF-8',
        'x-upload-content-type': 'video/mp4',
        'x-upload-content-length': String(size),
      },
      body: JSON.stringify(meta),
    },
  );
  const session = start.headers.get('location');
  if (!start.ok || !session) throw new Error(`upload start failed: ${start.status}`);
  const done = await fetch(session, {
    method: 'PUT',
    headers: { 'content-type': 'video/mp4', 'content-length': String(size) },
    body: await readFile(file),
  });
  const video = (await done.json().catch(() => ({}))) as { id?: unknown };
  if (!done.ok || typeof video.id !== 'string') throw new Error(`upload failed: ${done.status}`);
  return video.id;
}

/** Sets a video's own cover (thumbnails.set, 50 quota units). */
export async function setThumbnail(
  token: string,
  videoId: string,
  jpeg: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const url = new URL('https://www.googleapis.com/upload/youtube/v3/thumbnails/set');
  url.search = new URLSearchParams({ videoId }).toString();
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'image/jpeg' },
    body: await readFile(jpeg),
  });
  if (!res.ok) throw new Error(`thumbnail failed: ${res.status}`);
}

/** The most ids videos.list takes at once. */
const IDS_PER_CALL = 50;

/** videos.list statistics for these ids (1 quota unit per 50). */
export async function videoStats(
  token: string,
  ids: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ items: unknown[] }> {
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_CALL) groups.push(ids.slice(i, i + IDS_PER_CALL));
  const pages = await Promise.all(
    groups.map(async (group) => {
      const url = new URL('https://www.googleapis.com/youtube/v3/videos');
      url.search = new URLSearchParams({ part: 'statistics', id: group.join(',') }).toString();
      const res = await fetchImpl(url, { headers: { authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(`stats failed: ${res.status}`);
      return ((await res.json()) as { items?: unknown[] }).items ?? [];
    }),
  );
  return { items: pages.flat() };
}

/**
 * YouTube's own transcript of my video as SRT, or null while it has not made one (#926).
 * captions.list + captions.download: 250 quota units.
 */
export async function autoCaptions(
  token: string,
  videoId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  const get = async (path: string, params: Record<string, string>) => {
    const url = new URL(`https://www.googleapis.com/youtube/v3/captions${path}`);
    url.search = new URLSearchParams(params).toString();
    const res = await fetchImpl(url, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`captions failed: ${res.status}`);
    return res;
  };
  const { items = [] } = (await (await get('', { part: 'snippet', videoId })).json()) as {
    items?: { id: string; snippet?: { trackKind?: string } }[];
  };
  const auto = items.find((i) => i.snippet?.trackKind === 'asr');
  return auto ? (await get(`/${auto.id}`, { tfmt: 'srt' })).text() : null;
}

/** It answers 500 now and then and is fine a second later; one of those used to stop the whole report. */
const ANALYTICS_TRIES = 3;

/** One YouTube Analytics v2 report for my channel (read-only, #423). */
export async function analyticsReport(
  token: string,
  params: Record<string, string>,
  {
    fetchImpl = fetch,
    wait = sleep,
  }: { fetchImpl?: typeof fetch; wait?: (ms: number) => Promise<unknown> } = {},
): Promise<unknown> {
  const url = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
  url.search = new URLSearchParams({ ids: 'channel==MINE', ...params }).toString();
  for (let tries = 1; ; tries++) {
    const res = await fetchImpl(url, { headers: { authorization: `Bearer ${token}` } });
    if (res.ok) return res.json();
    if (res.status < 500 || tries >= ANALYTICS_TRIES)
      throw new Error(`analytics failed: ${res.status}`);
    await wait(tries * 1000);
  }
}

/** channels.list statistics for my channel (1 quota unit). */
export async function channelStats(
  token: string,
): Promise<{ subs: number; views: number; videos: number }> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true',
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`channel failed: ${res.status}`);
  const s =
    ((await res.json()) as { items?: { statistics?: Record<string, string> }[] }).items?.[0]
      ?.statistics ?? {};
  const num = (x?: string) => (x && /^\d+$/.test(x) ? Number(x) : 0);
  return { subs: num(s.subscriberCount), views: num(s.viewCount), videos: num(s.videoCount) };
}

/** Posts the channel's own top-level comment (commentThreads.insert, 50 quota units, #432). */
export async function postComment(token: string, videoId: string, text: string): Promise<string> {
  const res = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(commentThreadBody(videoId, text)),
  });
  if (!res.ok) throw new Error(`comment failed: ${res.status}`);
  return ((await res.json()) as { id?: string }).id ?? '';
}

/** My channel's id (channels.list part=id, 1 quota unit): tells our own comments apart (#447). */
export async function myChannelId(token: string): Promise<string> {
  const res = await fetch('https://www.googleapis.com/youtube/v3/channels?part=id&mine=true', {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`channel failed: ${res.status}`);
  const id = ((await res.json()) as { items?: { id?: string }[] }).items?.[0]?.id;
  if (!id) throw new Error('channel failed: no channel');
  return id;
}

/** My channel's newest 50 uploads (playlistItems.list, 1 unit, #735). */
export async function recentUploads(
  token: string,
  channelId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<unknown[]> {
  const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
  url.search = new URLSearchParams({
    part: 'snippet,contentDetails',
    // The uploads playlist is the channel id with UU in place of UC.
    playlistId: channelId.replace(/^UC/, 'UU'),
    maxResults: '50',
  }).toString();
  const res = await fetchImpl(url, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`uploads failed: ${res.status}`);
  return ((await res.json()) as { items?: unknown[] }).items ?? [];
}

/** Newest comment threads on all my videos, with replies (commentThreads.list, 1 unit, #447). */
export async function channelThreads(
  token: string,
  channelId: string,
  pageToken?: string,
): Promise<unknown> {
  const url = new URL('https://www.googleapis.com/youtube/v3/commentThreads');
  url.search = new URLSearchParams({
    part: 'snippet,replies',
    allThreadsRelatedToChannelId: channelId,
    order: 'time',
    maxResults: '50',
    textFormat: 'plainText',
    ...(pageToken ? { pageToken } : {}),
  }).toString();
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`threads failed: ${res.status}`);
  return res.json();
}

/** Replies under a viewer's comment as the channel (comments.insert, 50 units, #447). */
export async function postReply(token: string, parentId: string, text: string): Promise<string> {
  const res = await fetch('https://www.googleapis.com/youtube/v3/comments?part=snippet', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(replyBody(parentId, text)),
  });
  if (!res.ok) throw new Error(`reply failed: ${res.status}`);
  return ((await res.json()) as { id?: string }).id ?? '';
}
