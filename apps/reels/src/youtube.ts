/**
 * Uploading a finished reel to my YouTube channel as a Short (#394), with the official Data API.
 * Autopilot (#403, 사용자 2026-12-10 "관리까지 다 자동화"): reels that passed the self-check go up
 * PUBLIC; `private` stays available. Pure helpers here; the network calls live in cli/.
 */
import { readMeta } from './release.ts';

/** Channel management: upload, change privacy, read stats and comments, with one consent. */
export const UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube';
/**
 * Read-only analytics (retention, subscribers gained) and, once monetized, revenue (#423).
 * Asked in the same consent so running the channel never needs another login.
 */
export const SCOPES = [
  UPLOAD_SCOPE,
  'https://www.googleapis.com/auth/yt-analytics.readonly',
  'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
  // Comments (#432): the channel starts each thread with its vote question.
  'https://www.googleapis.com/auth/youtube.force-ssl',
];
export type Privacy = 'public' | 'private' | 'unlisted';

export interface UploadMetadata {
  snippet: {
    title: string;
    description: string;
    tags: string[];
    /** 22 = People & Blogs. */
    categoryId: string;
    defaultLanguage: string;
    defaultAudioLanguage: string;
  };
  status: {
    privacyStatus: Privacy;
    /** When YouTube opens a private video by itself (#1052). */
    publishAt?: string;
    selfDeclaredMadeForKids: false;
    /** YouTube's "altered or synthetic content" label: realistic AI-drawn scenes (#780). */
    containsSyntheticMedia?: boolean;
  };
}

/**
 * Text and audio language of every upload. Without the audio one YouTube guesses: both reels
 * with music and no voice were filed as Japanese (#1127).
 */
export const KOREAN = { defaultLanguage: 'ko', defaultAudioLanguage: 'ko' } as const;

const HIDDEN = /<!--[\s\S]*?-->\n?/g;
const TITLE_MAX = 100;
const SHORTS = ' #Shorts';

/**
 * One line asking viewers to subscribe (#496): 3천 조회에 구독 1명, 어디에도 권하는 말이 없었다.
 * Goes under the vote in the description and at the end of the channel's first comment.
 */
export const SUBSCRIBE_LINE = '매일 새 영상이 올라와요. 구독하면 다음 영상도 바로 볼 수 있어요 🔔';

/** Puts the subscribe line before the hashtag block (or at the end), once. */
function withSubscribe(description: string): string {
  if (description.includes(SUBSCRIBE_LINE)) return description;
  const blocks = description.split(/\n\n/);
  const at = blocks.findIndex((b, i) => i > 0 && b.trimStart().startsWith('#'));
  blocks.splice(at < 0 ? blocks.length : at, 0, SUBSCRIBE_LINE);
  return blocks.join('\n\n');
}

/** Title and description from the GitHub release (name + body). */
export function uploadMetadata(
  name: string,
  body: string,
  privacy: Privacy = 'public',
  publishAt: string | null = null,
): UploadMetadata {
  // YouTube rejects < and > in titles and descriptions.
  const clean = (s: string) => s.replace(/[<>]/g, '').trim();
  // Shorts that reached 10만 on small channels answered a drama on air and named it (#971).
  const drama = readMeta(body)?.drama;
  const tail = `${drama ? ` | 드라마 「${drama.replace(/[<>]/g, '')}」 실제 역사` : ''}${SHORTS}`;
  const base = clean(name)
    .slice(0, TITLE_MAX - tail.length)
    .trim();
  const description = withSubscribe(clean(body.replace(HIDDEN, '')).slice(0, 4800));
  const tags = [...description.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]!);
  return {
    snippet: {
      title: `${base}${tail}`,
      description,
      tags: [...new Set(tags)].slice(0, 15),
      categoryId: '22',
      ...KOREAN,
    },
    status: {
      // YouTube takes publishAt only on a private video, and opens it at that time.
      ...(publishAt && privacy === 'public'
        ? { privacyStatus: 'private', publishAt }
        : { privacyStatus: privacy }),
      selfDeclaredMadeForKids: false,
    },
  };
}

export interface UploadRecord {
  youtube: string;
  /** When it went public, or will (a booked morning reel, #1052). */
  at: string;
}

const LINE = /<!-- reel-upload (\{.*?\}) -->\n?/;

/** Reads the hidden upload line hq and the next run use to know a reel is already up. */
export function readUpload(body: string): UploadRecord | null {
  const m = LINE.exec(body);
  if (!m) return null;
  try {
    const x = JSON.parse(m[1]!) as Partial<UploadRecord>;
    return typeof x.youtube === 'string' && typeof x.at === 'string'
      ? { youtube: x.youtube, at: x.at }
      : null;
  } catch {
    return null;
  }
}

/**
 * Minimum time between two uploads (#656). Of 7 pairs uploaded minutes apart (12/15–12/18),
 * 4 had one video stuck at 0–4 views while singles mostly got 300–1,200: the Shorts feed tests
 * only one fresh upload from a small channel at a time.
 */
export const UPLOAD_GAP_MS = 2 * 3600_000;

/**
 * How long to wait before the next upload, from the release bodies' upload lines (0 = go).
 * A reel booked for later counts too: the wait ends clear of every upload, before and after.
 */
export function uploadWaitMs(bodies: string[], now: Date, gapMs = UPLOAD_GAP_MS): number {
  const times = bodies
    .map((b) => Date.parse(readUpload(b)?.at ?? ''))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  let t = now.getTime();
  for (const u of times) if (Math.abs(u - t) < gapMs) t = u + gapMs;
  return t - now.getTime();
}

const HOUR = 3600_000;
const KST = 9 * HOUR;

/** Reels uploaded before this KST hour are the morning slot (same edge as `slotKey`). */
const MORNING_ENDS = 11;

/** The KST hour a morning reel opens: 15:40, over 3 hours from both the noon and evening reels. */
export const MORNING_OPENS = 15 + 40 / 60;

/**
 * When a reel uploaded now should open, or null for right away (#1052). Of the 12 morning reels
 * uploaded one at a time (12/19–12/30), 5 stuck at 0–15 views; no noon or evening reel did.
 * The cause is unknown, so the morning reel is still made at 8 but opens in the afternoon.
 */
export function goesPublicAt(now: Date): string | null {
  const kst = now.getTime() + KST;
  const midnight = Math.floor(kst / (24 * HOUR)) * 24 * HOUR;
  if (kst - midnight >= MORNING_ENDS * HOUR) return null;
  return new Date(midnight - KST + MORNING_OPENS * HOUR).toISOString();
}

/** Puts (or replaces) the upload line just before the reel meta line. */
export function withUpload(body: string, record: UploadRecord): string {
  const line = `<!-- reel-upload ${JSON.stringify({ youtube: record.youtube, at: record.at })} -->\n`;
  const rest = body.replace(LINE, '');
  const meta = rest.indexOf('<!-- reel {');
  return meta < 0 ? `${rest}${line}` : `${rest.slice(0, meta)}${line}${rest.slice(meta)}`;
}

/**
 * This reel's video among my channel's uploads (playlistItems), or null. When an upload went
 * through but its record was lost, this is how the next run knows not to post it again (#735).
 * `since` is when the reel was made: an older video may share the title.
 */
export function findUploaded(items: unknown[], title: string, since: string): UploadRecord | null {
  const plain = (x: string) => x.normalize('NFC').replace(/\s+/g, ' ').trim();
  for (const item of items) {
    const { snippet, contentDetails } = (item ?? {}) as {
      snippet?: { title?: string; publishedAt?: string; resourceId?: { videoId?: string } };
      contentDetails?: { videoPublishedAt?: string };
    };
    const id = snippet?.resourceId?.videoId;
    // A booked reel is not public yet, so it only has the time it was added (#1052).
    const at = contentDetails?.videoPublishedAt ?? snippet?.publishedAt;
    if (!id || !at || plain(snippet?.title ?? '') !== plain(title)) continue;
    if (Date.parse(at) >= Date.parse(since)) return { youtube: id, at };
  }
  return null;
}

/** Google's consent page for a desktop app (loopback redirect): channel management + analytics. */
export function authUrl(clientId: string, redirect: string, state: string): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  }).toString();
  return url.toString();
}

export interface VideoStats {
  views: number;
  likes: number;
  comments: number;
}

/** videos.list?part=statistics → numbers by video id (missing counts are 0). */
export function statsFromApi(json: unknown): Record<string, VideoStats> {
  const items = (json as { items?: unknown[] }).items ?? [];
  const out: Record<string, VideoStats> = {};
  const n = (x: unknown) => (typeof x === 'string' && /^\d+$/.test(x) ? Number(x) : 0);
  for (const it of items as { id?: unknown; statistics?: Record<string, unknown> }[]) {
    if (typeof it.id !== 'string') continue;
    const s = it.statistics ?? {};
    out[it.id] = { views: n(s.viewCount), likes: n(s.likeCount), comments: n(s.commentCount) };
  }
  return out;
}

/* ───────────── Seed comment (#432) ───────────── */

const SEEDED = /<!-- reel-comment (\{.*?\}) -->/;

/**
 * The channel's own first comment: the vote block of the caption (between the title and the
 * "재구성" note). An empty thread makes people hesitate; a question to answer starts it.
 */
export function seedCommentText(body: string): string | null {
  const blocks = body.split(/\r?\n\r?\n/).map((b) => b.trim());
  const ask = blocks[1];
  if (!ask || ask.startsWith('※') || ask.startsWith('<!--') || ask.startsWith('#')) return null;
  return `${ask.slice(0, 500 - SUBSCRIBE_LINE.length - 2)}\n\n${SUBSCRIBE_LINE}`;
}

export const readSeeded = (body: string) => SEEDED.test(body);

export function withSeeded(body: string, rec: { youtube: string; at: string }): string {
  if (readSeeded(body)) return body;
  const line = `<!-- reel-comment ${JSON.stringify({ youtube: rec.youtube, at: rec.at })} -->\n`;
  return body.endsWith('\n') ? body + line : `${body}\n${line}`;
}

export const commentThreadBody = (videoId: string, text: string) => ({
  snippet: { videoId, topLevelComment: { snippet: { textOriginal: text } } },
});
