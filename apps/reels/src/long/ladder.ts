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
}

export interface Ladder {
  /** What climbs, e.g. "바다 깊이". */
  title: string;
  steps: LadderStep[];
  /** The world's colour at the start and at the end, e.g. sunlit sea to black ("#3fa7d6", "#02040a"). */
  colors?: [string, string];
}

interface WithLadder {
  ladder?: Ladder;
  chapters: { lines: { step?: number }[] }[];
}

export const LADDER_STEPS = { min: 4, max: 12 };

export function ladderErrors(s: WithLadder): string[] {
  const l = s.ladder;
  if (!l) return [];
  const errs: string[] = [];
  const steps = Array.isArray(l.steps) ? l.steps : [];
  if (!l.title?.trim()) errs.push('사다리에 title이 필요해요');
  if (steps.length < LADDER_STEPS.min || steps.length > LADDER_STEPS.max)
    errs.push(
      `사다리 단계는 ${LADDER_STEPS.min}~${LADDER_STEPS.max}개예요 (지금 ${steps.length}개)`,
    );
  if (steps.some((x) => !x?.value?.trim() || !x?.label?.trim()))
    errs.push('사다리 단계마다 value와 label이 필요해요');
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

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** The colour of the world at a level, between the ladder's start and end colours. */
export function colorAt(colors: [string, string], level: number): string {
  const [a, b] = colors.map(hex) as [number[], number[]];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * level)).join(',')})`;
}
