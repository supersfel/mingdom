/**
 * Reels made by apps/reels are stored as GitHub prereleases tagged `reels/…`
 * (format written by apps/reels/src/release.ts).
 */
export interface RawRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  created_at: string;
  /** Publish time; created_at is the tagged commit's (#360). */
  published_at?: string | null;
  html_url: string;
  assets: { name: string; browser_download_url: string; size: number }[];
}

export interface Reel {
  tag: string;
  title: string;
  format: string;
  seconds: number | null;
  /** Ready to paste when posting (title, vote, hashtags). */
  caption: string;
  credits: string[];
  createdAt: string;
  video: string;
  thumb: string | null;
  page: string;
  sizeMb: number;
  /** Views per app, recorded on the release by apps/reels `stats` (#321). */
  stats?: { youtube?: number; instagram?: number; tiktok?: number; at: string };
  /** YouTube video id once uploaded (apps/reels `upload`, #403). */
  youtube?: string;
}

/** Where an uploaded reel plays on YouTube. */
export const shortsUrl = (id: string) => `https://www.youtube.com/shorts/${encodeURIComponent(id)}`;

const UPLOAD = /<!-- reel-upload (\{.*?\}) -->/;
const VIDEO_ID = /^[\w-]{6,20}$/;

function youtubeId(body: string): string | undefined {
  const m = UPLOAD.exec(body);
  if (!m) return undefined;
  try {
    const id = (JSON.parse(m[1]!) as { youtube?: unknown }).youtube;
    return typeof id === 'string' && VIDEO_ID.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

const STATS = /<!-- reel-stats (\{.*?\}) -->/;

function stats(body: string): Reel['stats'] {
  const m = STATS.exec(body);
  if (!m) return undefined;
  try {
    const x = JSON.parse(m[1]!) as Record<string, unknown>;
    if (typeof x.at !== 'string') return undefined;
    const out: NonNullable<Reel['stats']> = { at: x.at };
    for (const app of PLATFORMS) {
      const v = x[app];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[app] = Math.round(v);
    }
    return out;
  } catch {
    return undefined;
  }
}

export const totalViews = (r: Pick<Reel, 'stats'>) =>
  PLATFORMS.reduce((sum, p) => sum + (r.stats?.[p] ?? 0), 0);

/** 950 → "950", 12800 → "1.3만", 1250000 → "125만". */
export function viewsLabel(n: number): string {
  if (n < 10_000) return n.toLocaleString('ko-KR');
  const man = n / 10_000;
  return `${man >= 100 ? Math.round(man) : Math.round(man * 10) / 10}만`;
}

const META = /<!-- reel (\{.*?\}) -->/;
/** Every hidden record line, known or not (upload, comment, stats …): none belongs in a post (#729). */
const HIDDEN = /<!--[\s\S]*?-->\n?/g;

function meta(body: string): { format?: string; seconds?: number } {
  const m = META.exec(body);
  if (!m) return {};
  try {
    const x: unknown = JSON.parse(m[1]!);
    if (typeof x !== 'object' || x === null) return {};
    const { format, seconds } = x as Record<string, unknown>;
    return {
      ...(typeof format === 'string' ? { format } : {}),
      ...(typeof seconds === 'number' ? { seconds } : {}),
    };
  } catch {
    return {};
  }
}

export function toReel(r: RawRelease): Reel | null {
  if (!r.tag_name.startsWith('reels/')) return null;
  const video = r.assets.find((a) => a.name.endsWith('.mp4'));
  if (!video) return null;
  const body = r.body ?? '';
  const m = meta(body);
  const lines = body.replace(HIDDEN, '').split('\n');
  const seen = stats(body);
  const yt = youtubeId(body);
  const isCredit = (l: string) => /^(사진|일러스트):/.test(l);
  const credits = lines.filter(isCredit).map((l) => l.trim());
  const caption = lines
    .filter((l) => !isCredit(l))
    .join('\n')
    .trim();
  return {
    tag: r.tag_name,
    title: r.name?.trim() || caption.split('\n')[0] || '릴스',
    format: m.format ?? r.tag_name.split('-').at(-1) ?? '',
    seconds: m.seconds ?? null,
    caption,
    credits,
    createdAt: r.published_at ?? r.created_at,
    video: video.browser_download_url,
    thumb: r.assets.find((a) => /\.(jpe?g|png|webp)$/.test(a.name))?.browser_download_url ?? null,
    page: r.html_url,
    sizeMb: Math.round(video.size / 1_000_000),
    ...(seen ? { stats: seen } : {}),
    ...(yt ? { youtube: yt } : {}),
  };
}

/* ───────────── Posting (#319) ───────────── */

export const PLATFORMS = ['youtube', 'instagram', 'tiktok'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_NAMES: Record<Platform, string> = {
  youtube: '유튜브',
  instagram: '인스타',
  tiktok: '틱톡',
};
const PLATFORM_TAGS: Record<Platform, string> = {
  youtube: '#shorts',
  instagram: '#릴스 #썰',
  tiktok: '#틱톡 #썰',
};
/** YouTube's title limit. */
const YT_TITLE_MAX = 100;

/**
 * The text to paste when posting on each app. YouTube's Shorts upload only asks for a title
 * (one line, ≤ 100 chars); Instagram and TikTok take the whole caption plus the photo credits
 * (CC BY photos must be credited where they are shown).
 */
export function postText(reel: Reel, platform: Platform): string {
  const tags = PLATFORM_TAGS[platform];
  if (platform === 'youtube') {
    const room = YT_TITLE_MAX - tags.length - 1;
    const title = reel.title.replace(/\s+/g, ' ').trim();
    const cut = title.length > room ? `${title.slice(0, room - 1)}…` : title;
    return `${cut} ${tags}`;
  }
  const credits = reel.credits.length ? `\n\n${reel.credits.join('\n')}` : '';
  return `${reel.caption} ${tags}${credits}`;
}

const REEL_TAG = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;
export const isReelTag = (tag: string) => REEL_TAG.test(tag);
/** Same-origin copy of a reel's video (GitHub downloads send no CORS headers, so share needs it). */
export const videoPath = (tag: string) => `/api/reels/video?tag=${encodeURIComponent(tag)}`;

const FORMAT_LABELS = new Map([
  ['card', '이슈 정리'],
  ['story', '썰'],
  ['toon', '만화 썰'],
  ['life', '실화 인물'],
  ['sim', '숫자 시뮬레이션'],
  ['top3', 'TOP3'],
]);

/** A Map, so a tag like `…-constructor` can't pull an Object prototype key in as a label. */
export function formatLabel(format: string): string {
  return FORMAT_LABELS.get(format) ?? '릴스';
}

const kstDay = (d: Date) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/** Made on the same Korean calendar day as `now`. */
export function isToday(iso: string, now: Date): boolean {
  return kstDay(new Date(iso)) === kstDay(now);
}

/* ───────────── Requests from the app ("새로 만들어 줘") ───────────── */

export const REQUEST_FORMATS = ['auto', 'card', 'story', 'top3'] as const;
export type RequestFormat = (typeof REQUEST_FORMATS)[number];
export interface ReelRequestInput {
  /** Empty = pick from today's hot topics. */
  topic: string;
  format: RequestFormat;
}
export interface ReelRequest extends ReelRequestInput {
  number: number;
  createdAt: string;
  /** The PC has picked it up. */
  making: boolean;
}

export const REQUEST_LABEL = 'reels:request';
export const MAKING_LABEL = 'reels:making';
export const TOPIC_MAX = 60;
const REQUEST_META = /<!-- reel-request (\{.*?\}) -->/;

export function checkRequest(x: unknown): ReelRequestInput | null {
  if (typeof x !== 'object' || x === null) return null;
  const { topic, format } = x as Record<string, unknown>;
  if (typeof topic !== 'string' || typeof format !== 'string') return null;
  const t = topic.replace(/\s+/g, ' ').trim();
  if (t.length > TOPIC_MAX || !(REQUEST_FORMATS as readonly string[]).includes(format)) return null;
  return { topic: t, format: format as RequestFormat };
}

/** JSON that can sit inside an HTML comment: `<` `>` become \u escapes, which JSON.parse reads back. */
const safeJson = (x: unknown) =>
  JSON.stringify(x).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

export function requestIssue(r: ReelRequestInput): {
  title: string;
  body: string;
  labels: string[];
} {
  const what =
    r.topic || `오늘 화제에서${r.format === 'auto' ? '' : ` (${formatLabel(r.format)})`}`;
  return {
    title: `릴스 요청: ${what}`,
    body: `앱에서 보낸 릴스 요청이에요. 이 PC의 예약 작업이 만들어서 결과 링크를 달고 닫아요.\n\n<!-- reel-request ${safeJson(r)} -->\n`,
    labels: [REQUEST_LABEL],
  };
}

export interface RawRequestIssue {
  number: number;
  title: string;
  body: string | null;
  created_at: string;
  labels: { name: string }[];
}

export function toRequest(i: RawRequestIssue): ReelRequest | null {
  const m = REQUEST_META.exec(i.body ?? '');
  let input: ReelRequestInput | null = null;
  try {
    input = m ? checkRequest(JSON.parse(m[1]!)) : null;
  } catch {
    input = null;
  }
  if (!input) return null;
  return {
    number: i.number,
    ...input,
    createdAt: i.created_at,
    making: i.labels.some((l) => l.name === MAKING_LABEL),
  };
}

/** How long a just-sent request shows on its own while GitHub's label list catches up. */
const SENT_GRACE_MS = 5 * 60_000;

/**
 * GitHub's issue list by label lags a few seconds behind a new issue, so the screen keeps what this
 * phone just sent until the list has it (then the listed one wins, e.g. once it is "만드는 중").
 */
export function withSent(listed: ReelRequest[], sent: ReelRequest[], now: Date): ReelRequest[] {
  const known = new Set(listed.map((r) => r.number));
  const fresh = sent.filter(
    (r) => !known.has(r.number) && now.getTime() - Date.parse(r.createdAt) < SENT_GRACE_MS,
  );
  // Newest first, like the server list.
  return [...fresh.reverse(), ...listed];
}
