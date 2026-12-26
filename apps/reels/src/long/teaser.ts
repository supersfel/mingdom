/**
 * A vertical 40~58 s Short that leads to a long-form episode (#833): the same descent in fast steps,
 * real surprises on the way, and one question only the long video answers. Shorts get ~1,000 views
 * here while a new long video gets almost none, so this is how viewers find it.
 */
import { contrast } from '../theme.ts';
import { UPLOAD_GAP_MS, type Privacy, type UploadMetadata } from '../youtube.ts';
import { colorAt } from './ladder.ts';
import { shotsOf, type LongPicture, type LongScript } from './long.ts';

export interface TeaserLine extends LongPicture {
  say: string;
  /** The ladder step this line arrives at. */
  step?: number;
  /** Closer on one part of the picture, e.g. zoom 1.8 at "80% 60%". */
  zoom?: number;
  at?: string;
}

export interface Teaser {
  title: string;
  /** Stays on top the whole time; `mark` is the gold part. */
  head: { text: string; mark: string };
  lines: TeaserLine[];
  /** On screen over the last line. */
  end: string;
}

/** Faster than the long video: a Short is left at the first slow second. */
export const TEASER_RATE = '+40%';
/** Letters per second at TEASER_RATE, breaths included. */
const LETTERS = 5.5;
export const SECONDS = { min: 35, max: 58 };
const TITLE_MAX = 90;

export function checkTeaser(t: Teaser, episode: LongScript): string[] {
  const errs: string[] = [];
  if (!t.title?.trim() || t.title.length > TITLE_MAX) errs.push(`제목은 1~${TITLE_MAX}자예요`);
  if (!t.head?.mark || !t.head.text.includes(t.head.mark))
    errs.push('head의 강조(mark)가 문구 안에 있어야 해요');
  if (!t.end?.trim()) errs.push('마지막 안내(end)가 필요해요');
  const known = new Set(shotsOf(episode).map((s) => s.image));
  if (episode.cover?.photo) known.add(episode.cover.photo);
  const steps = episode.ladder?.steps.length ?? 0;
  let last = -1;
  t.lines.forEach((l, i) => {
    const where = `${i + 1}줄`;
    if (!l.say?.trim()) errs.push(`${where}: say가 비었어요`);
    if (!known.has(l.image)) errs.push(`${where}: 롱폼에 없는 사진이에요: ${l.image}`);
    if (l.zoom !== undefined && !(l.zoom >= 1 && l.zoom <= 2.5))
      errs.push(`${where}: zoom은 1~2.5예요`);
    if (l.at !== undefined && !/^\d{1,3}% \d{1,3}%$/.test(l.at))
      errs.push(`${where}: at은 "80% 60%"처럼 적어요`);
    if (l.step === undefined) return;
    if (!Number.isInteger(l.step) || l.step < 0 || l.step >= steps)
      errs.push(`${where}: step ${l.step}은 없는 단계예요`);
    else if (l.step < last) errs.push(`${where}: step이 뒤로 가요`);
    else last = l.step;
  });
  const letters = t.lines.map((l) => l.say.replace(/[^0-9A-Za-z가-힣]/g, '').length);
  const sec = letters.reduce((a, b) => a + b, 0) / LETTERS;
  if (sec < SECONDS.min || sec > SECONDS.max)
    errs.push(`길이가 ${SECONDS.min}~${SECONDS.max}초여야 해요 (약 ${Math.round(sec)}초)`);
  return errs;
}

export const GOLD = '#ffcf4a';
/** Contrast of the gold words (the white ones are always above it). */
const READABLE = 4.5;

const toHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/**
 * The two ends of the gradient behind the headline and the captions: the world's colour at this
 * step, dimmed only as far as the words need. A daytime sky hid the gold numbers (#842).
 */
export function backdrop(colors: [string, string] | undefined, shade: number): [string, string] {
  if (!colors) return ['#0b1020', '#0b1020'];
  return [-0.1, 0.25].map((d) => {
    let rgb = colorAt(colors, Math.min(1, Math.max(0, shade + d)))
      .match(/\d+/g)!
      .map(Number);
    while (contrast(GOLD, toHex(rgb)) < READABLE) rgb = rgb.map((v) => v * 0.96);
    return toHex(rgb);
  }) as [string, string];
}

const NUMBER = /^(-?[\d,]+(?:\.\d+)?)(\D*)$/;

/** The big number on its way from one step to the next: "1,000m" → "1,500m" → "2,000m". */
export function countUp(from: string, to: string, k: number): string {
  const [a, b] = [NUMBER.exec(from), NUMBER.exec(to)];
  if (k >= 1 || !a || !b || a[2] !== b[2]) return to;
  const [x, y] = [a, b].map((m) => Number(m[1]!.replace(/,/g, ''))) as [number, number];
  // `|| 0`: a rounded -0 would show as "-0".
  return `${(Math.round(x + (y - x) * Math.max(0, k)) || 0).toLocaleString('en-US')}${b[2]}`;
}

export function teaserMetadata(
  t: Teaser,
  episode: LongScript,
  id: string,
  credits: string[],
  privacy: Privacy = 'public',
): UploadMetadata {
  const clean = (x: string) => x.replace(/[<>]/g, '').trim();
  return {
    snippet: {
      title: `${clean(t.title)} #Shorts`,
      description: clean(
        [
          `▶ 전체 영상 「${episode.title}」: https://youtu.be/${id}`,
          '',
          `사진: ${credits.map((c) => c.replace(/^사진: /, '')).join(' / ')}`,
          '',
          '#Shorts',
        ].join('\n'),
      ),
      tags: [],
      categoryId: '27',
      defaultLanguage: 'ko',
    },
    status: { privacyStatus: privacy, selfDeclaredMadeForKids: false },
  };
}

/** The long video's id from the episode notes, or null while it is not online. */
export const episodeId = (notes: string) =>
  /^업로드: https:\/\/youtu\.be\/([\w-]+)/m.exec(notes)?.[1] ?? null;

const TEASER = /^예고: (https:\/\/youtu\.be\/[\w-]+)/m;
export const withTeaser = (notes: string, id: string) =>
  notes.replace(/^(업로드: .*)$/m, `$1\n예고: https://youtu.be/${id}`);

/** Why the teaser must not go up, or null. `rendered` is the script its video was made from. */
export function teaserBlock(notes: string, script: string, rendered: string | null): string | null {
  if (!episodeId(notes)) return '롱폼을 먼저 올려야 해요';
  const url = TEASER.exec(notes)?.[1];
  if (url) return `이미 올렸어요: ${url}`;
  const same = (a: string, b: string) =>
    JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b));
  if (rendered === null || !same(script, rendered))
    return '렌더한 뒤에 대본이 바뀌었어요. long:teaser를 다시 돌려요';
  return null;
}

/** When my videos went up, from playlistItems. */
export const uploadTimes = (items: unknown[]): number[] =>
  items
    .map((i) =>
      Date.parse(
        (i as { contentDetails?: { videoPublishedAt?: string } } | null)?.contentDetails
          ?.videoPublishedAt ?? '',
      ),
    )
    .filter(Number.isFinite);

/** When the daily reels go up, KST hours (reels.yml starts 20 minutes earlier). */
const REEL_HOURS = [8, 12, 19];
const HOUR = 3600_000;

/** How long until the teaser is 2 hours clear of every other upload, before and after (0 = go). */
export function teaserWaitMs(uploads: number[], now: Date): number {
  const start = now.getTime();
  const midnight = Math.floor((start + 9 * HOUR) / (24 * HOUR)) * 24 * HOUR - 9 * HOUR;
  const reels = [0, 1].flatMap((d) => REEL_HOURS.map((h) => midnight + (d * 24 + h) * HOUR));
  let t = Math.max(start, ...uploads.map((u) => u + UPLOAD_GAP_MS));
  for (const r of reels) if (Math.abs(r - t) < UPLOAD_GAP_MS) t = r + UPLOAD_GAP_MS;
  return t - start;
}
