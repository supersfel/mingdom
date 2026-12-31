import {
  KOREAN,
  MORNING_OPENS,
  UPLOAD_GAP_MS,
  type Privacy,
  type UploadMetadata,
} from '../youtube.ts';
import { SOURCES_HEAD, sourceLines, type LongScript } from './long.ts';

/** YouTube's limits. The description's is in bytes: Korean letters take three. */
const TITLE_MAX = 100;
const DESCRIPTION_MAX_BYTES = 5000;
/** 27 = Education. */
const CATEGORY = '27';
/** Set in an episode's notes (.md) while the user has not said yes yet. */
const WAITING = '사용자 확인 기다림';
const UPLOADED = /^업로드: (https:\/\/youtu\.be\/[\w-]+)/m;

/** Title and description of a long-form video. Never cuts: the photo credits come last. */
export function longMetadata(
  s: LongScript,
  description: string,
  privacy: Privacy = 'public',
): UploadMetadata {
  // YouTube rejects < and >.
  const clean = (x: string) => x.replace(/[<>]/g, '').trim();
  const title = clean(s.title);
  const text = clean(description);
  if (title.length > TITLE_MAX) throw new Error(`제목이 ${TITLE_MAX}자를 넘어요 (${title.length})`);
  const bytes = Buffer.byteLength(text);
  if (bytes > DESCRIPTION_MAX_BYTES)
    throw new Error(
      `설명이 ${DESCRIPTION_MAX_BYTES}바이트를 넘어요 (${bytes}). 사진이나 참고 자료를 줄여요`,
    );
  const drawn = s.chapters.some((c) => c.lines.some((l) => l.scene || l.shots?.length));
  return {
    snippet: {
      title,
      description: text,
      tags: [],
      categoryId: CATEGORY,
      ...KOREAN,
    },
    status: {
      privacyStatus: privacy,
      selfDeclaredMadeForKids: false,
      ...(drawn ? { containsSyntheticMedia: true } : {}),
    },
  };
}

/** Why this episode must not go up now, or null when it may. `rendered` is the script it was made from. */
export function uploadBlock(notes: string, script: string, rendered: string | null): string | null {
  const url = UPLOADED.exec(notes)?.[1];
  if (url) return `이미 올렸어요: ${url}`;
  if (notes.includes(WAITING)) return '사용자 확인을 기다리는 편이에요';
  // The sources are only in the description, which withSources() keeps up to date.
  // With a cover as the first screen the title is not drawn either (#868).
  const video = (x: string) => {
    const s = JSON.parse(x) as LongScript;
    return JSON.stringify({ ...s, sources: undefined, ...(s.cover ? { title: undefined } : {}) });
  };
  const same = (a: string, b: string) => video(a) === video(b);
  if (rendered === null || !same(script, rendered))
    return '렌더한 뒤에 대본이 바뀌었어요. long:make를 다시 돌려요';
  return null;
}

/** The rendered description with the script's sources as they are now (a source may be added later). */
export function withSources(description: string, s: LongScript): string {
  const lines = description.split('\n');
  const from = lines.indexOf(SOURCES_HEAD);
  const to = lines.indexOf('', from);
  if (from < 0 || to < 0) throw new Error(`설명에 '${SOURCES_HEAD}' 목록이 없어요`);
  return [...lines.slice(0, from + 1), ...sourceLines(s), ...lines.slice(to)].join('\n');
}

export interface Episode {
  title: string;
  id: string;
}

/** The public episode that went up last: file names do not tell the order. */
export const previousEpisode = (episodes: Episode[], at: Map<string, number>): Episode | null =>
  episodes
    .filter((e) => at.has(e.id))
    .reduce<Episode | null>((a, b) => (a && at.get(a.id)! > at.get(b.id)! ? a : b), null);

/** The description with a link to the previous episode under the hook, as long as there is room (#911). */
export function withPrevious(description: string, prev: Episode | null): string {
  const cut = description.indexOf('\n\n');
  if (!prev || cut < 0) return description;
  const link = `https://youtu.be/${prev.id}`;
  const texts = [`${prev.title} – ${link}`, link].map(
    (x) => `${description.slice(0, cut)}\n\n앞 편: ${x}${description.slice(cut)}`,
  );
  return texts.find((t) => Buffer.byteLength(t) <= DESCRIPTION_MAX_BYTES) ?? description;
}

/** The notes with the upload on the first line, where the next run looks. */
export const withUploaded = (notes: string, id: string) =>
  `업로드: https://youtu.be/${id}\n\n${notes}`;

/** When the episode was started, from its file name: an older video may share the title. */
export function episodeDate(file: string): string {
  const m = /(\d{4})(\d{2})(\d{2})-[a-z0-9-]+\.json$/.exec(file);
  if (!m) throw new Error('파일 이름 형식: long/<yyyymmdd>-<영어-slug>.json');
  return `${m[1]}-${m[2]}-${m[3]}T00:00:00+09:00`;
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

/** When the daily reels open, KST hours: the morning one waits until the afternoon (#1052). */
const REEL_HOURS = [12, MORNING_OPENS, 19];
/** A teaser takes the evening reel's place (#988), so it only stays clear of the other two. */
export const TEASER_CLEAR_OF = [12, MORNING_OPENS];
const HOUR = 3600_000;

/** How long until an upload is 2 hours clear of every other upload, before and after (0 = go). */
export function clearWaitMs(uploads: number[], now: Date, reelHours = REEL_HOURS): number {
  const start = now.getTime();
  const midnight = Math.floor((start + 9 * HOUR) / (24 * HOUR)) * 24 * HOUR - 9 * HOUR;
  const reels = [0, 1].flatMap((d) => reelHours.map((h) => midnight + (d * 24 + h) * HOUR));
  let t = Math.max(start, ...uploads.map((u) => u + UPLOAD_GAP_MS));
  for (const r of reels) if (Math.abs(r - t) < UPLOAD_GAP_MS) t = r + UPLOAD_GAP_MS;
  return t - start;
}

/** One episode a day (#1084, ADR 0017). Under 24 hours, so the evening slot does not drift later. */
const LONG_GAP_MS = 20 * HOUR;

/** Like clearWaitMs, but also a day after the previous episode (`last`, null = none up yet). */
export function longWaitMs(uploads: number[], last: number | null, now: Date): number {
  const from = Math.max(now.getTime(), last === null ? 0 : last + LONG_GAP_MS);
  return from - now.getTime() + clearWaitMs(uploads, new Date(from));
}
