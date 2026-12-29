/**
 * The ladder (#817, ADR 0012): one thought experiment pushed step by step to the end
 * ("바다로 끝까지 내려가면"). A gauge climbs to each step and a ladder on the right shows how far we are.
 */

export interface LadderStep {
  /** The big number, e.g. "4,000m". */
  value: string;
  /** What this step is, e.g. "심해 평원". */
  label: string;
  /** Where it sits on the gauge, 0 (start) to 1 (the end). The writer picks the scale. */
  level: number;
  /** How far the world's colour has turned, 0 to 1, when it differs from the gauge: the sea is black long before the bottom (#821). */
  shade?: number;
}

export interface Ladder {
  /** What climbs, e.g. "바다 깊이". */
  title: string;
  steps: LadderStep[];
  /** The world's colour at the start and at the end, e.g. sunlit sea to black ("#3fa7d6", "#02040a"). */
  colors?: [string, string];
  /** The journey climbs (sky, heat): the gauge fills from the bottom up, not down like the sea (#823). */
  up?: boolean;
  /**
   * "full": photos fill the screen instead of floating as cards (#1036). For stories whose world
   * colour says nothing, and so that any frame YouTube picks as the cover reads on a phone.
   */
  photos?: 'full';
}

/** Whether photos float as cards over the coloured world: only then does the world show. */
export const photosAsCards = (l: Pick<Ladder, 'colors' | 'photos'> | undefined): boolean =>
  !!l?.colors && l.photos !== 'full';

/** How far down the screen a level sits, 0 (top) to 1 (bottom). */
export const downScreen = (l: Pick<Ladder, 'up'>, level: number) => (l.up ? 1 - level : level);

interface WithLadder {
  ladder?: Ladder;
  chapters: { lines: { step?: number }[] }[];
}

export const LADDER_STEPS = { min: 4, max: 12 };
/** Longest "value · label" of the ladder on the right; a longer one covers the picture (#821). */
export const STEP_NAME_MAX = 16;
export const stepName = (x: LadderStep) => `${x.value} · ${x.label}`;

export function ladderErrors(s: WithLadder): string[] {
  const l = s.ladder;
  if (!l) return [];
  const errs: string[] = [];
  const steps = Array.isArray(l.steps) ? l.steps : [];
  if (!l.title?.trim()) errs.push('사다리에 title이 필요해요');
  if (l.up !== undefined && typeof l.up !== 'boolean') errs.push('사다리 up은 true나 false예요');
  if (steps.length < LADDER_STEPS.min || steps.length > LADDER_STEPS.max)
    errs.push(
      `사다리 단계는 ${LADDER_STEPS.min}~${LADDER_STEPS.max}개예요 (지금 ${steps.length}개)`,
    );
  if (steps.some((x) => !x?.value?.trim() || !x?.label?.trim()))
    errs.push('사다리 단계마다 value와 label이 필요해요');
  for (const x of steps)
    if (stepName(x).length > STEP_NAME_MAX)
      errs.push(`사다리 단계 이름이 길어 사진을 가려요 (${STEP_NAME_MAX}자까지): ${stepName(x)}`);
  if (steps.some((x) => x.shade !== undefined && !(x.shade >= 0 && x.shade <= 1)))
    errs.push('사다리 shade는 0~1이에요');
  const rising = steps.every(
    (x, i) => x.level >= 0 && x.level <= 1 && (i === 0 || x.level > steps[i - 1]!.level),
  );
  if (l.colors && !(l.colors.length === 2 && l.colors.every((c) => /^#[0-9a-f]{6}$/i.test(c))))
    errs.push('사다리 colors는 "#rrggbb" 두 개예요');
  if (!rising) errs.push('사다리 level은 0~1 사이에서 단계마다 커져야 해요');
  const seen = new Set<number>();
  let last = -1;
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((ln, li) => {
      if (ln.step === undefined) return;
      const where = `${ci + 1}장 ${li + 1}줄`;
      if (!Number.isInteger(ln.step) || ln.step < 0 || ln.step >= steps.length)
        return errs.push(`${where}: step ${ln.step}은 없는 단계예요 (0~${steps.length - 1})`);
      if (ln.step < last) errs.push(`${where}: step이 뒤로 가요 (${last} → ${ln.step})`);
      last = Math.max(last, ln.step);
      seen.add(ln.step);
    }),
  );
  steps.forEach((_, i) => {
    if (!seen.has(i)) errs.push(`${i}단계(${steps[i]!.label})에 도착하는 줄이 없어요`);
  });
  return errs;
}

/** For each line from the first step on: the step it shows, and the step before it (-1 at the start). */
export function stepsByLine(s: WithLadder): Map<string, { step: number; from: number }> {
  const out = new Map<string, { step: number; from: number }>();
  if (!s.ladder) return out;
  let now = -1;
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((ln, li) => {
      const from = now;
      if (ln.step !== undefined) now = ln.step;
      if (now >= 0) out.set(`c${ci}l${li}`, { step: now, from });
    }),
  );
  return out;
}

/** The same for the world behind: a chapter title stands where the last line left us, not at the start (#827). */
export function worldByLine(s: WithLadder): Map<string, { step: number; from: number }> {
  const out = stepsByLine(s);
  let now = 0;
  s.chapters.forEach((c, ci) => {
    out.set(`c${ci}`, { step: now, from: now });
    c.lines.forEach((_, li) => (now = out.get(`c${ci}l${li}`)?.step ?? now));
  });
  return out;
}

/** The world's colour position at a gauge level, evenly between the steps around it. */
export function shadeAt(l: Pick<Ladder, 'steps'>, level: number): number {
  const at = (x: LadderStep) => x.shade ?? x.level;
  const next = l.steps.findIndex((x) => x.level >= level);
  if (next === 0) return at(l.steps[0]!);
  if (next < 0) return at(l.steps.at(-1)!);
  const [a, b] = [l.steps[next - 1]!, l.steps[next]!];
  return at(a) + ((at(b) - at(a)) * (level - a.level)) / (b.level - a.level);
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** The colour of the world at a level, between the ladder's start and end colours. */
export function colorAt(colors: [string, string], level: number): string {
  const [a, b] = colors.map(hex) as [number[], number[]];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * level)).join(',')})`;
}

const NUMBER = /^(-?[\d,]+(?:\.\d+)?)(\D*)$/;

/** The big number on its way from one step to the next: "1,000m" → "1,500m" → "2,000m". */
export function countUp(from: string, to: string, k: number): string {
  const [a, b] = [NUMBER.exec(from), NUMBER.exec(to)];
  if (k >= 1 || !a || !b || a[2] !== b[2]) return to;
  if (k <= 0) return from;
  const [x, y] = [a, b].map((m) => Number(m[1]!.replace(/,/g, ''))) as [number, number];
  // Whole numbers on the way: a smaller gap (0.5mm → 0.08mm) would pass through a wrong "0mm" (#856).
  if (Math.abs(y - x) < 2) return to;
  // Commas as the steps are written: a year is "1988년", never "1,988년" (#914).
  const useGrouping = ![a, b].some((m) => /^-?\d{4}/.test(m[1]!));
  // `|| 0`: a rounded -0 would show as "-0".
  return `${(Math.round(x + (y - x) * k) || 0).toLocaleString('en-US', { useGrouping })}${b[2]}`;
}
