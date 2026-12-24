import { bigIllustUrl, type Illust } from './illust.ts';
import type { Script } from './script.ts';

/**
 * Real photos instead of gradients and emoji (what made reels look machine-made, #271).
 * Openverse indexes Flickr, Wikimedia Commons and more; only licenses that allow reuse in a video
 * with a credit are asked for: CC0, public domain and CC BY (BY-SA/ND/NC are left out).
 */
export interface Found {
  url: string;
  license: string;
  creator: string | null;
  width: number | null;
  height: number | null;
  mature: boolean;
}

/** A downloaded photo, as the renderer gets it (`file` is relative to the job folder). */
export interface Photo {
  file: string;
  credit: string;
  /** Width / height, when known: decides whether a photo fills the frame (#755). */
  ratio?: number;
  /** A いらすとや drawing (transparent, shown whole) rather than a photo (#316); a drawn toon panel (#545). */
  kind?: 'illust' | 'toon';
}
export type Photos = Record<string, Photo>;

const LICENSES = ['cc0', 'pdm', 'by'];
/** Flickr serves 1024px on the long side; anything with a 600px short side fills the frame well. */
const MIN_SIDE = 600;

export function searchUrl(query: string): string {
  const u = new URL('https://api.openverse.org/v1/images/');
  u.searchParams.set('q', query);
  u.searchParams.set('license', LICENSES.join(','));
  u.searchParams.set('mature', 'false');
  u.searchParams.set('page_size', '20');
  return u.href;
}

/**
 * First reusable, safe, big-enough photo in search order. Public-domain marks come last (#494):
 * on Openverse they are mostly archive scans (old black-and-white street shots) that make a reel
 * look dated, so one is used only when no CC0/CC BY photo fits.
 */
export function pickPhoto(list: Found[], used: Set<string> = new Set()): Found | undefined {
  const fits = (f: Found) =>
    LICENSES.includes(f.license) &&
    !f.mature &&
    !used.has(f.url) &&
    Math.min(f.width ?? 0, f.height ?? 0) >= MIN_SIDE;
  return list.find((f) => f.license !== 'pdm' && fits(f)) ?? list.find(fits);
}

export function credit(f: Found): string {
  const license = f.license === 'by' ? 'CC BY' : f.license === 'pdm' ? '퍼블릭 도메인' : 'CC0';
  return f.creator ? `사진: ${f.creator} · ${license}` : `사진: ${license}`;
}

/** Wikimedia serves fixed thumbnail widths; 960px is plenty for a 1080px-wide frame. */
export function thumbUrl(url: string): string {
  const m = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(\w)\/(\w\w)\/([^/?]+)$/.exec(
    url,
  );
  if (!m) return url;
  const [, a, b, file] = m;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${a}/${b}/${file}/960px-${file}`;
}

/** The beats that ask for a photo, keyed like the voice clips. */
export function photoQueries(s: Script): { key: string; query: string }[] {
  const out: { key: string; query: string }[] = [];
  if (s.hook.pic) out.push({ key: 'hook', query: s.hook.pic });
  s.lines.forEach((l, i) => l.pic && out.push({ key: `line${i}`, query: l.pic }));
  [...(s.items ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .forEach((it) => it.pic && out.push({ key: `item${it.rank}`, query: it.pic }));
  return out;
}

/** The photo on screen during beat `key`: the latest one at or before it in `order`. */
export function photoAt(photos: Photos, order: string[], key: string): Photo | undefined {
  for (let i = order.indexOf(key); i >= 0; i--) {
    const p = photos[order[i]!];
    if (p) return p;
  }
  return undefined;
}

/**
 * Search terms to try in order (#309): Openverse often times out or finds nothing for three-word
 * queries, so fall back to word pairs, then single words (last words first: they carry the noun).
 */
export function simplerQueries(query: string): string[] {
  const words = query.trim().split(/\s+/).filter(Boolean);
  const out = [words.join(' ')];
  // Shorter tries never keep a filler word: "on table" finds random tables, not the topic (#313).
  for (let n = words.length - 1; n >= 1; n--)
    for (let i = words.length - n; i >= 0; i--) {
      const part = words.slice(i, i + n);
      if (!part.some((w) => FILLER.has(w.toLowerCase()))) out.push(part.join(' '));
    }
  return [...new Set(out)];
}
const FILLER = new Set([
  'a',
  'an',
  'the',
  'on',
  'in',
  'at',
  'of',
  'to',
  'for',
  'with',
  'and',
  'by',
]);

/** A reel must not open on an empty frame (#309): lend the first photo found to the hook. */
export function fillHook(photos: Photos, order: string[]): Photos {
  if (photos.hook) return photos;
  const first = order.map((k) => photos[k]).find(Boolean);
  return first ? { ...photos, hook: first } : photos;
}

/** One line of the dry run; the address lets us open the drawing and spot lettering (#741). */
export const previewLine = (key: string, query: string, pick?: Illust) =>
  `${key}: ${query} → ${pick ? `${pick.title} ${bigIllustUrl(pick.url)}` : '맞는 그림 없음 → 검색어를 바꿔 주세요'}`;

/** Lines from a picture dry run that need a new search word (#708). */
const PREVIEW_PROBLEM = /→ (맞는 그림 없음|검색 실패)/;

/**
 * The dry run as markdown for the workflow's run summary and the `pics-preview.md` asset (#708):
 * a cloud session can't reach いらすとや itself, so the workflow searches and shows the result.
 */
export function previewSummary(lines: string[]): string {
  const problems = lines.filter((l) => PREVIEW_PROBLEM.test(l)).length;
  return [
    '### 그림 미리 보기',
    '',
    `장면 ${lines.length}개 · 문제 ${problems}개 (그림 제목이 장면과 안 맞으면 검색어를 바꿔 다시 보내요)`,
    '',
    ...lines.map((l) => `- ${l}`),
    '',
  ].join('\n');
}
