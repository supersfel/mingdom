import type { Track } from './track.ts';

/**
 * 지식 롱폼 (#767): one everyday "왜 ~일까" question answered over 8~15 minutes, in chapters, with
 * a source for each. YouTube refuses mass-produced templates, so the checks insist on research and
 * on pictures that keep changing rather than on a fixed layout.
 */
export type Graphic =
  | { kind: 'number'; value: string; label: string }
  | { kind: 'bars'; title: string; items: { label: string; value: number; text: string }[] }
  | { kind: 'timeline'; items: { when: string; what: string }[]; at: number };

export interface LongLine {
  /** Read aloud, and shown as the subtitle. */
  say: string;
  /** Exact Wikimedia Commons file; without a picture the last one stays. */
  photo?: string;
  focus?: string;
  zoom?: number;
  /** What the photo really shows, when it is not the very thing being told ("자료 사진 · 교토"). */
  note?: string;
  graphic?: Graphic;
}

export interface LongScript {
  title: string;
  /** Words on the thumbnail. */
  thumb: { text: string; highlight: string };
  chapters: { title: string; lines: LongLine[] }[];
  /** What was checked, where; `chapter` counts from 1. */
  facts: { chapter: number; claim: string; url: string; source: string }[];
}

export const LONG = {
  width: 1920,
  height: 1080,
  fps: 30,
  voice: 'male',
  rate: '+12%',
  /** Silence after a line, a chapter and the last word, seconds. */
  tail: 0.12,
  gap: 0.18,
  chapterGap: 1.1,
  end: 1.5,
  /** Syllables a second, pauses included. */
  syllables: 5.4,
  minSeconds: 8 * 60,
  maxSeconds: 15 * 60,
  /** Two subtitle rows. */
  say: 62,
  title: 60,
  chapterTitle: 20,
  /** Longest one picture may stay, seconds. */
  hold: 26,
  description: 5000,
} as const;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const isStr = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const syllables = (t: string) => t.replace(/[^0-9A-Za-z가-힣]/g, '').length;
const secondsOf = (say: string) => syllables(say) / LONG.syllables;

export function longSeconds(s: LongScript): number {
  return s.chapters.flatMap((c) => c.lines).reduce((sum, l) => sum + secondsOf(l.say), 0);
}

function graphicError(g: unknown): string | null {
  if (!isObj(g)) return '그래픽 형식이 틀렸어요';
  if (g.kind === 'number')
    return isStr(g.value) && isStr(g.label) ? null : '숫자와 설명이 필요해요';
  const items = list(g.items);
  if (g.kind === 'bars') {
    const ok =
      isStr(g.title) &&
      items.length >= 2 &&
      items.length <= 5 &&
      items.every((i) => isObj(i) && isStr(i.label) && isStr(i.text) && Number(i.value) >= 0) &&
      items.some((i) => isObj(i) && Number(i.value) > 0);
    return ok ? null : '막대는 제목과 2~5개 값이 필요해요';
  }
  if (g.kind === 'timeline') {
    const ok =
      items.length >= 2 &&
      items.length <= 5 &&
      items.every((i) => isObj(i) && isStr(i.when) && isStr(i.what)) &&
      Number.isInteger(g.at) &&
      items[g.at as number] !== undefined;
    return ok ? null : '연표는 2~5칸과 지금 위치(at)가 필요해요';
  }
  return '그래픽은 number·bars·timeline 중 하나예요';
}

const hostOf = (url: unknown): string | null => {
  if (!isStr(url) || !url.startsWith('https://') || !URL.canParse(url)) return null;
  return new URL(url).host;
};

/** Everything wrong with a long script, in Korean; empty means it can be rendered. */
export function checkLong(x: unknown): string[] {
  if (!isObj(x)) return ['대본이 객체가 아니에요'];
  const errors: string[] = [];
  if (!isStr(x.title) || x.title.length > LONG.title) errors.push(`제목은 ${LONG.title}자 이하`);
  const thumb = x.thumb;
  if (
    !isObj(thumb) ||
    !isStr(thumb.text) ||
    !isStr(thumb.highlight) ||
    !thumb.text.includes(thumb.highlight)
  )
    errors.push('썸네일 글자와 그 안의 강조할 말이 필요해요');
  const chapters = list(x.chapters);
  if (chapters.length < 5) errors.push('장은 5개 이상이에요');
  let total = 0;
  let held = 0;
  for (const [c, ch] of chapters.entries()) {
    const at = `${c + 1}장`;
    if (!isObj(ch) || !isStr(ch.title) || ch.title.length > LONG.chapterTitle)
      errors.push(`${at} 제목은 ${LONG.chapterTitle}자 이하`);
    const lines = list(isObj(ch) ? ch.lines : undefined);
    if (lines.length < 3) errors.push(`${at}은 3줄 이상이에요`);
    for (const [l, line] of lines.entries()) {
      const where = `${at} ${l + 1}줄`;
      if (!isObj(line) || !isStr(line.say)) {
        errors.push(`${where}에 말할 내용이 없어요`);
        continue;
      }
      if (line.say.length > LONG.say) errors.push(`${where}은 ${LONG.say}자 이하 (자막 두 줄)`);
      if (line.photo !== undefined && line.graphic !== undefined)
        errors.push(`${where}은 사진과 그래픽 중 하나만 써요`);
      if (line.photo !== undefined && !(isStr(line.photo) && line.photo.startsWith('File:')))
        errors.push(`${where} 사진은 "File:…" 이름이에요`);
      if (line.graphic !== undefined) {
        const bad = graphicError(line.graphic);
        if (bad) errors.push(`${where} ${bad}`);
      }
      const seen = line.photo !== undefined || line.graphic !== undefined;
      if (c === 0 && l === 0 && !seen) errors.push('첫 줄에 사진이 필요해요');
      const seconds = secondsOf(line.say);
      const before = held;
      held = seen ? seconds : held + seconds;
      if (held > LONG.hold && (seen || before <= LONG.hold))
        errors.push(`${where}까지 같은 화면이 ${LONG.hold}초를 넘어요`);
      total += seconds;
    }
  }
  if (total < LONG.minSeconds || total > LONG.maxSeconds)
    errors.push(`길이는 8~15분이에요 (지금 약 ${(total / 60).toFixed(1)}분)`);
  const facts = list(x.facts);
  const hosts = new Set<string>();
  for (const [i, f] of facts.entries()) {
    const host = isObj(f) ? hostOf(f.url) : null;
    if (!isObj(f) || !isStr(f.claim) || !isStr(f.source) || !host)
      errors.push(`${i + 1}번째 근거에 내용·자료 이름·https 주소가 필요해요`);
    else hosts.add(host);
  }
  if (hosts.size < 3) errors.push('근거는 서로 다른 사이트 3곳 이상이에요');
  chapters.forEach((_, c) => {
    if (!facts.some((f) => isObj(f) && f.chapter === c + 1))
      errors.push(`${c + 1}장에 근거가 없어요`);
  });
  return errors;
}

/** Everything the voice reads, keyed "c<chapter>l<line>" from 0. */
export const longSegments = (s: LongScript): { key: string; text: string }[] =>
  s.chapters.flatMap((c, ci) => c.lines.map((l, li) => ({ key: `c${ci}l${li}`, text: l.say })));

export const chapterOf = (key: string): number => Number(/^c(\d+)/.exec(key)?.[1] ?? 0);

/** Puts the spoken clips on the clock, with a longer breath where a chapter begins. */
export function placeLong(
  clips: { key: string; length: number }[],
): { start: number; end: number }[] {
  let t = 0;
  return clips.map((c, i) => {
    const prev = clips[i - 1];
    if (prev) t += chapterOf(prev.key) === chapterOf(c.key) ? LONG.gap : LONG.chapterGap;
    const start = t;
    t += c.length;
    return { start, end: t };
  });
}

/** The line whose picture is on screen while `key` is read. */
export function visualAt(s: LongScript, key: string): { key: string; line: LongLine } {
  const all = s.chapters.flatMap((c, ci) =>
    c.lines.map((line, li) => ({ key: `c${ci}l${li}`, line })),
  );
  const upTo = all.slice(0, all.findIndex((x) => x.key === key) + 1);
  return upTo.findLast((x) => x.line.photo ?? x.line.graphic) ?? all[0]!;
}

const stamp = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** "0:00 제목" lines: YouTube turns them into chapters when the first is 0:00. */
export function chapterStamps(s: LongScript, track: Track): string[] {
  return s.chapters.map((c, i) => {
    const start = track.clips.find((k) => k.key === `c${i}l0`)?.start ?? 0;
    return `${stamp(i === 0 ? 0 : start)} ${c.title}`;
  });
}

export function longDescription(s: LongScript, track: Track, credits: string[]): string {
  const sources = [...new Set(s.facts.map((f) => `- ${f.source} ${f.url}`))];
  return [
    s.title,
    '',
    ...chapterStamps(s, track),
    '',
    '참고 자료',
    ...sources,
    '',
    '사진 (위키미디어 공용)',
    ...new Set(credits.map((c) => `- ${c}`)),
    '',
    '목소리는 음성 합성으로 만들었어요.',
  ]
    .join('\n')
    .slice(0, LONG.description);
}
