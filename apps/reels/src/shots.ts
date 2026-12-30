import { photoAt, type Photo, type Photos } from './photos.ts';
import type { Script } from './script.ts';

/** What a 실화 인물 reel frames at one beat (#755). */
export interface Shot {
  /** The beat this picture was set at: its slow push-in starts there. */
  since: string;
  key: string;
  photo: string | undefined;
  /** Set by the script; without one the photo is shown as it fits best. */
  focus: string | undefined;
  zoom: number | undefined;
  /** Name on the photo, '' for none. */
  who: string;
}

/**
 * The shot at every beat. The subject's name goes only on the opening photo (and its returns):
 * on 2026-12-24 it sat on her husband and on a street, as if they were her. Any other photo is
 * named by its own line or not at all.
 */
export function lifeShots(script: Script): Shot[] {
  const beats = [
    { key: 'hook', ...script.hook, who: script.hook.who ?? script.who },
    ...script.lines.flatMap((l, i) => [
      { ...l, key: `line${i}` },
      ...(l.cuts ?? []).map((c, n) => ({ ...c, key: `line${i}.${n + 1}` })),
    ]),
  ];
  const out: Shot[] = [];
  for (const b of beats) {
    const last = out.at(-1);
    const changed = b.photo !== undefined || b.focus !== undefined || b.zoom !== undefined;
    const photo = b.photo ?? last?.photo;
    const own =
      b.photo === undefined ? last?.who : b.photo === script.hook.photo ? beats[0]!.who : '';
    out.push({
      key: b.key,
      since: changed || !last ? b.key : last.since,
      photo,
      focus: changed ? b.focus : last?.focus,
      zoom: changed ? b.zoom : last?.zoom,
      who: b.who ?? own ?? '',
    });
  }
  // The last picture used to stand still under both closing lines, 8~12 seconds (2026-12-27, #881).
  // The question now goes back to the opening face, which also joins the loop to frame 0.
  if (script.take) out.push({ ...out.at(-1)!, key: 'take' });
  return [...out, { ...out[0]!, key: 'outro', since: 'outro' }];
}

/** A shot on the reel's clock. */
export interface TimedShot extends Shot {
  start: number;
  end: number;
  /** When its picture came in, maybe lines ago: the slow push-in counts from there. */
  from: number;
}

/** When every shot is on screen: the cuts of a line share its time evenly (#940). */
export function scheduleShots(
  shots: Shot[],
  clips: { key: string; start: number; end: number }[],
): TimedShot[] {
  const beat = (s: Shot) => s.key.split('.')[0]!;
  const starts = new Map<string, number>();
  return shots.flatMap((shot) => {
    const clip = clips.find((c) => c.key === beat(shot));
    if (!clip) return [];
    const group = shots.filter((s) => beat(s) === clip.key);
    const step = (clip.end - clip.start) / group.length;
    const start = clip.start + step * group.indexOf(shot);
    starts.set(shot.key, start);
    const end = shot === group.at(-1) ? clip.end : start + step;
    return [{ ...shot, start, end, from: starts.get(shot.since) ?? start }];
  });
}

/** The photo of a beat: a beat without its own keeps the one before, the outro has the opening's. */
export const shotPhoto = (photos: Photos, order: string[], key: string): Photo | undefined =>
  photoAt(photos, order, key === 'outro' ? 'hook' : key);

/** Narrower than this (width / height), filling the wide frame would cut a head or a chin. */
const UPRIGHT = 0.95;

export interface Frame {
  /** The whole photo inside the frame, over its own blur. */
  whole: boolean;
  focus: string;
  zoom: number;
}

export function frameOf(shot: Shot | undefined, photo: Photo | undefined): Frame {
  const framed = shot?.focus !== undefined || shot?.zoom !== undefined;
  return {
    whole: !framed && photo?.ratio !== undefined && photo.ratio < UPRIGHT,
    focus: shot?.focus ?? '50% 10%',
    zoom: shot?.zoom ?? 1,
  };
}

/** Keeps 못·안 on the same line as the word after it (#753: "평생 못 / 잊은 사형수"). */
export const glue = (text: string) => text.replace(/(^|\s)([못안]) (?=\S)/g, '$1$2\u00a0');

/**
 * How the opening photo moves while the title is read. The first three seconds used to be one
 * still, and about 60~80% of viewers swiped there: frame 0 is as framed, then it jumps closer once.
 */
export const OPENING = { drift: 0.045, jump: 0.6, jumpSeconds: 0.2, by: 0.14, max: 0.3 } as const;

/** Extra zoom of the opening photo, `t` seconds in. */
export function openingPush(t: number): number {
  const p = Math.min(1, Math.max(0, (t - OPENING.jump) / OPENING.jumpSeconds));
  return Math.min(OPENING.max, t * OPENING.drift + OPENING.by * p * (2 - p));
}

/** What the title promises after its last comma ("…떠난 선장, 51년 뒤 온 사람들"), '' without one. */
export const promiseOf = (title: string) =>
  title.includes(', ') ? title.slice(title.lastIndexOf(', ') + 2).trim() : '';

/**
 * All six 실화 인물 reels with analytics lost 25~45% of their viewers between about 3 and 14
 * seconds, then held (2026-12-27, #877). There the picture stood still for 3~5 seconds a line,
 * so a long line now moves closer once more half way.
 */
export const EARLY = { until: 15, minLine: 2.6, jumpSeconds: 0.2, by: 0.12 } as const;

/** Extra zoom of a line's picture at `t` seconds on the reel's clock. */
export function earlyPunch(line: { start: number; end: number }, t: number): number {
  const length = line.end - line.start;
  if (line.start >= EARLY.until || length < EARLY.minLine) return 0;
  const p = Math.min(1, Math.max(0, (t - line.start - length / 2) / EARLY.jumpSeconds));
  return EARLY.by * p * (2 - p);
}

/** How much closer than framed a shot is at `t` seconds on the reel's clock. */
export function pushOf(shot: TimedShot, t: number): { push: number; punch: number } {
  const since = Math.max(0, t - shot.from);
  return {
    push:
      shot.since === 'hook'
        ? openingPush(since)
        : 0.03 + Math.min(0.14, since * 0.018) + Math.max(0, 0.05 - since * 0.25),
    punch: shot.key === 'hook' ? 0 : earlyPunch(shot, t),
  };
}

/**
 * The shot sheet: every shot as it ends, when it is closest. It used to show them all barely
 * moved, so a face that lost its chin 0.8 seconds in looked fine there (#1069).
 */
export function sheetShots(script: Script, clips: Parameters<typeof scheduleShots>[1]) {
  const shots = scheduleShots(lifeShots(script), clips);
  const closest = shots.map((shot) => ({ shot, ...pushOf(shot, shot.end) }));
  return shots[0] ? [{ shot: shots[0], push: 0, punch: 0 }, ...closest] : [];
}

/** The caption is all there after this much of its line, so it can still be read whole. */
export const REVEAL = 0.6;

/**
 * How much of a caption shows when `p` (0~1) of it has been spoken: whole words, at least the
 * first, and the highlight never in halves.
 */
export function revealCut(text: string, mark: string, p: number): number {
  const from = mark ? text.indexOf(mark) : -1;
  const inMark = (i: number) => from >= 0 && i > from && i < from + mark.length;
  for (const m of text.matchAll(/ /g)) {
    const end = m.index + 1;
    if (end >= p * text.length && !inMark(end)) return end;
  }
  return text.length;
}

/** The title over a 실화 photo: two lines at most, the third went under the photo (#1056). */
export const TITLE = { size: 100, lines: 2 } as const;

/** Width in em of the title's font, from measured widths (Pretendard Black, a little on the safe side). */
const emOf = (text: string) =>
  [...text].reduce((n, c) => n + (/\s/.test(c) ? 0.22 : /[가-힣]/.test(c) ? 0.88 : 0.6), 0);

/** Lines the title takes: words break only at plain spaces, and never inside the highlight (#595). */
function titleLines(text: string, mark: string, room: number): number {
  const whole = mark ? text.split(mark).join(mark.replace(/\s/g, '\u00a0')) : text;
  let lines = 1;
  let used = 0;
  for (const word of whole.split(' ')) {
    const w = emOf(word);
    if (w > room) return Infinity;
    if (used && used + emOf(' ') + w > room) {
      lines++;
      used = w;
    } else used += (used ? emOf(' ') : 0) + w;
  }
  return lines;
}

/** Largest title size, up to TITLE.size, at which the whole title stays above the photo. */
export function titleSize(text: string, mark: string, width: number): number {
  let size: number = TITLE.size;
  while (size > 40 && titleLines(text, mark, width / size) > TITLE.lines) size -= 2;
  return size;
}
