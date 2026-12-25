/**
 * Long-form knowledge videos (#767): 8~15 minute horizontal explainers with real sources, like the
 * "왜 ~일까?" channels. A script is a hook, chapters of narrated lines (each over a Wikimedia
 * Commons photo named exactly, so no wrong picture slips in) and the sources the facts came from.
 */
/** A number, bars or a timeline drawn over the line's dimmed picture. */
export type LongChart =
  | { kind: 'number'; value: string; label: string }
  | { kind: 'bars'; title: string; items: { label: string; value: number; text: string }[] }
  | { kind: 'timeline'; items: { when: string; what: string }[]; at: number };

export interface LongLine {
  /** What the narrator says. */
  say: string;
  /** Exact Commons file title, e.g. "File:Water deer.jpg". */
  image: string;
  /** Optional short on-screen note (a number, a name) over the picture. */
  note?: string;
  /** What the picture really shows when it is only an illustration ("자료 사진 · 독일 뮌헨"). */
  where?: string;
  chart?: LongChart;
}

export interface LongChapter {
  title: string;
  lines: LongLine[];
}

export interface LongScript {
  /** Video title (a question works best). */
  title: string;
  /** The first sentence: why keep watching. */
  hook: string;
  chapters: LongChapter[];
  sources: { title: string; url: string }[];
}

/** Narration speed for long-form: calmer than shorts (Edge TTS rate). */
export const LONG_RATE = '+15%';
/** Korean syllables per second at LONG_RATE, measured roughly; the real voice decides. */
export const LONG_SYLLABLES_PER_SECOND = 5.8;
export const LONG_LIMITS = { minMinutes: 8, maxMinutes: 16, minChapters: 4, minSources: 3 };

const syllables = (s: string) => s.replace(/[\s.,!?·~"'()…-]/g, '').length;

export function estimateMinutes(s: LongScript): number {
  return linesOf(s).reduce((n, l) => n + syllables(l.text), 0) / LONG_SYLLABLES_PER_SECOND / 60;
}

const text = (x: unknown): boolean => typeof x === 'string' && x.trim().length > 0;

/** Why a chart cannot be drawn, or null. Takes unknown: scripts are hand-written JSON. */
function chartError(x: unknown): string | null {
  const c = (x ?? {}) as Record<string, unknown>;
  const items = (Array.isArray(c.items) ? c.items : []) as Record<string, unknown>[];
  const fits = items.length >= 2 && items.length <= 5;
  if (c.kind === 'number')
    return text(c.value) && text(c.label) ? null : '숫자 chart에는 value와 label이 필요해요';
  if (c.kind === 'bars') {
    const ok = items.every((i) => text(i?.label) && text(i?.text) && Number(i?.value) >= 0);
    return fits && ok && text(c.title) && items.some((i) => Number(i.value) > 0)
      ? null
      : '막대 chart에는 제목과 값 2~5개가 필요해요';
  }
  if (c.kind === 'timeline') {
    const ok = items.every((i) => text(i?.when) && text(i?.what));
    return fits && ok && items[c.at as number] ? null : '연표 chart에는 2~5칸과 at이 필요해요';
  }
  return 'chart는 number·bars·timeline 중 하나예요';
}

/** What is wrong with a script, in Korean; empty when it can be made. */
export function checkLong(s: LongScript): string[] {
  const errs: string[] = [];
  if (!s.title?.trim()) errs.push('제목이 없어요');
  if (!s.hook?.trim()) errs.push('첫 문장(hook)이 없어요');
  const m = estimateMinutes(s);
  if (m < LONG_LIMITS.minMinutes || m > LONG_LIMITS.maxMinutes)
    errs.push(
      `길이가 약 ${m.toFixed(1)}분이에요 (${LONG_LIMITS.minMinutes}~${LONG_LIMITS.maxMinutes}분이어야 해요)`,
    );
  if (s.chapters.length < LONG_LIMITS.minChapters)
    errs.push(`챕터가 ${s.chapters.length}개예요 (${LONG_LIMITS.minChapters}개 이상)`);
  if (s.sources.length < LONG_LIMITS.minSources)
    errs.push(`참고 자료가 ${s.sources.length}개예요 (${LONG_LIMITS.minSources}개 이상)`);
  for (const src of s.sources)
    if (!/^https:\/\//.test(src.url)) errs.push(`참고 자료 주소는 https여야 해요: ${src.url}`);
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      if (l.chart !== undefined) {
        const bad = chartError(l.chart);
        if (bad) errs.push(`${ci + 1}장 ${li + 1}줄: ${bad}`);
      }
      if (!l.say?.trim()) errs.push(`${ci + 1}장 ${li + 1}줄: 말할 내용이 없어요`);
      if (!l.image) errs.push(`${ci + 1}장 ${li + 1}줄: 사진이 없어요`);
      else if (!/^File:.+\.(jpe?g|png|webp|tiff?)$/i.test(l.image))
        errs.push(`${ci + 1}장 ${li + 1}줄: 사진은 Commons 파일 이름(File:…)으로 적어요`);
    }),
  );
  errs.push(...stillErrors(s));
  return errs;
}

/** Longest run of lines over one picture (about 15 seconds); a chart in between counts as a cut. */
const MAX_SAME = 3;

function stillErrors(s: LongScript): string[] {
  const errs: string[] = [];
  let run = 0;
  let last = '';
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      run = l.chart ? 0 : l.image === last ? run + 1 : 1;
      last = l.image;
      if (l.image && run === MAX_SAME + 1)
        errs.push(`${ci + 1}장 ${li + 1}줄: 같은 사진이 ${MAX_SAME}줄 넘게 이어져요`);
    }),
  );
  return errs;
}

export interface LongShot {
  /** The line whose picture it is. */
  key: string;
  /** The clip it comes in with: a chapter card already shows its first line's picture. */
  from: string;
  image: string;
}

/** Pictures in order, a run of lines over the same one counted once so its drift never restarts. */
export function shotsOf(s: LongScript): LongShot[] {
  const shots: LongShot[] = [];
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      if (shots.at(-1)?.image === l.image) return;
      const key = `c${ci}l${li}`;
      const from = li > 0 ? key : ci > 0 ? `c${ci}` : 'hook';
      shots.push({ key, from, image: l.image });
    }),
  );
  return shots;
}

/** Everything read aloud, in order: the hook, then each chapter's title and lines. */
export function linesOf(s: LongScript): { key: string; text: string; chapter: number }[] {
  const out = [{ key: 'hook', text: s.hook, chapter: -1 }];
  s.chapters.forEach((c, ci) => {
    out.push({ key: `c${ci}`, text: c.title, chapter: ci });
    c.lines.forEach((l, li) => out.push({ key: `c${ci}l${li}`, text: l.say, chapter: ci }));
  });
  return out;
}

/** YouTube chapter time: "MM:SS", or "H:MM:SS" past an hour. */
export function stamp(sec: number): string {
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600);
  const mm = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Start second of each chapter; the first is 0 so YouTube shows chapters (it needs 00:00). */
export function chapterStarts(clips: { key: string; start: number }[], s: LongScript): number[] {
  return s.chapters.map((_, ci) =>
    ci === 0 ? 0 : (clips.find((c) => c.key === `c${ci}`)?.start ?? 0),
  );
}

/** The description: hook, chapter list, sources and photo credits. */
export function description(s: LongScript, starts: number[], credits: string[]): string {
  return [
    s.hook,
    '',
    ...s.chapters.map((c, i) => `${stamp(starts[i] ?? 0)} ${c.title}`),
    '',
    '참고 자료',
    ...s.sources.map((x) => `${x.title} – ${x.url}`),
    '',
    '사진 (Wikimedia Commons)',
    ...credits,
  ].join('\n');
}

/** Subtitle chunks: whole words up to `maxChars` letters, each shown until the next begins. */
export function subtitleChunks(
  words: { text: string; start: number; end: number }[],
  maxChars = 22,
): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  for (const w of words) {
    const last = out.at(-1);
    if (last && (last.text + w.text).replace(/\s/g, '').length <= maxChars) {
      last.text = `${last.text} ${w.text}`;
      last.end = w.end;
    } else out.push({ ...w });
  }
  for (let i = 0; i < out.length - 1; i++) out[i]!.end = out[i + 1]!.start;
  return out;
}

/** A tiny placeholder for the Remotion studio; real scripts come from the long-form skill. */
export const SAMPLE_LONG: LongScript = {
  title: '고라니는 왜 아무도 안 먹을까',
  hook: '사슴고기는 고급 요리인데, 고라니는 왜 식탁에 없을까요?',
  chapters: [
    {
      title: '뿔 대신 송곳니',
      lines: [{ say: '고라니는 뿔이 없어요.', image: 'File:Water deer.jpg' }],
    },
  ],
  sources: [],
};
