/**
 * Reels made by apps/reels are stored as GitHub prereleases tagged `reels/…`
 * (format written by apps/reels/src/release.ts).
 */
export interface RawRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  created_at: string;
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
}

const META = /<!-- reel (\{.*?\}) -->/;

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
  const lines = body.replace(META, '').split('\n');
  const credits = lines.filter((l) => l.startsWith('사진:')).map((l) => l.trim());
  const caption = lines
    .filter((l) => !l.startsWith('사진:'))
    .join('\n')
    .trim();
  return {
    tag: r.tag_name,
    title: r.name?.trim() || caption.split('\n')[0] || '릴스',
    format: m.format ?? r.tag_name.split('-').at(-1) ?? '',
    seconds: m.seconds ?? null,
    caption,
    credits,
    createdAt: r.created_at,
    video: video.browser_download_url,
    thumb: r.assets.find((a) => /\.(jpe?g|png|webp)$/.test(a.name))?.browser_download_url ?? null,
    page: r.html_url,
    sizeMb: Math.round(video.size / 1_000_000),
  };
}

export function formatLabel(format: string): string {
  return (
    ({ card: '이슈 정리', story: '썰', top3: 'TOP3' } as Record<string, string>)[format] ?? '릴스'
  );
}

const kstDay = (d: Date) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);

/** Made on the same Korean calendar day as `now`. */
export function isToday(iso: string, now: Date): boolean {
  return kstDay(new Date(iso)) === kstDay(now);
}
