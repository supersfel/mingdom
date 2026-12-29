/**
 * "만약 ~하면?" data-simulation Shorts (#1017). One question stays pinned on top while a single
 * scene keeps changing: here a stack of things climbs past real landmarks, its count and height
 * counting up, then a second, personal question brings it back down to earth. No cuts and no
 * voice — the benchmark (책읽는 부엉이들, 52만~98만 views) reads as calm because of that.
 */

export interface SimStop {
  /** Height in metres. */
  at: number;
  label: string;
  /** Drawing beside the line; guessed from the label when missing. */
  icon?: string;
}

export interface SimLeg {
  /** How many items are stacked. */
  count: number;
  /** Landmarks passed on the way up, lowest first. */
  stops: SimStop[];
  /** What the stack is measured against at the end (may be above the top). */
  target: SimStop;
  /** The answer, said once the stack stops. */
  finale: string;
}

export interface SimScript {
  kind: 'sim';
  /** Upload title. */
  title: string;
  /** Pinned on top the whole time: two short lines. */
  question: [string, string];
  item: { name: string; /** Height of one item, metres. */ size: number };
  climb: SimLeg;
  twist: SimLeg & { question: string };
  /** Why it must not go out for now. */
  hold?: string;
  /** The comment question at the end. */
  ask: string;
  /** Where every number comes from (description). */
  sources: string[];
  /** What was assumed or staged (description). */
  assume: string[];
}

export interface Key {
  t: number;
  h: number;
}

export interface SimPlan {
  climbStart: number;
  climbEnd: number;
  /** Climb finished: the answer and the target gauge. */
  finaleEnd: number;
  twistStart: number;
  twistEnd: number;
  askStart: number;
  total: number;
  climb: Key[];
  twist: Key[];
}

const INTRO = 2.2;
const CLIMB = 33;
const FINALE = 4.5;
const DROP = 2.5;
const TWIST = 9;
const TWIST_HOLD = 3.5;
const ASK = 4.5;
/** Pause at each landmark. */
const DWELL = 0.7;
export const QUESTION_MAX = 14;
/** Longer landmark names run under the stack. */
export const LABEL_MAX = 7;

/** Keys for one leg: a pause at every landmark, moves sized by how many tenfolds they cover. */
function legKeys(start: number, duration: number, from: number, leg: SimLeg): Key[] {
  const top = leg.count * from;
  const points = [from, ...leg.stops.map((s) => s.at).filter((h) => h > from && h < top), top];
  const moves = points.slice(1).map((h, i) => Math.max(0.35, Math.log10(h / points[i]!)));
  const movesTotal = moves.reduce((a, b) => a + b, 0);
  const moving = duration - DWELL * (points.length - 2);
  const keys: Key[] = [{ t: start, h: from }];
  let t = start;
  moves.forEach((m, i) => {
    t += (m / movesTotal) * moving;
    keys.push({ t, h: points[i + 1]! });
    if (i < moves.length - 1) {
      t += DWELL;
      keys.push({ t, h: points[i + 1]! });
    }
  });
  return keys;
}

export function planSim(s: SimScript): SimPlan {
  const climbStart = INTRO;
  const climbEnd = climbStart + CLIMB;
  const finaleEnd = climbEnd + FINALE;
  const twistStart = finaleEnd + DROP;
  const twistEnd = twistStart + TWIST;
  const askStart = twistEnd + TWIST_HOLD;
  return {
    climbStart,
    climbEnd,
    finaleEnd,
    twistStart,
    twistEnd,
    askStart,
    total: askStart + ASK,
    climb: legKeys(climbStart, CLIMB, s.item.size, s.climb),
    twist: legKeys(twistStart, TWIST, s.item.size, s.twist),
  };
}

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/** Stack height at time t: eased between keys, in tenfolds (log scale). */
export function heightAt(keys: Key[], t: number): number {
  if (t <= keys[0]!.t) return keys[0]!.h;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b.t) {
      if (a.h === b.h || b.t === a.t) return b.h;
      const x = ease((t - a.t) / (b.t - a.t));
      return 10 ** (Math.log10(a.h) + x * (Math.log10(b.h) - Math.log10(a.h)));
    }
  }
  return keys[keys.length - 1]!.h;
}

const comma = (n: number) => Math.round(n).toLocaleString('en-US');

/** 6,629 · 1만 5,857 · 40억 9,800만 */
export function fmtCount(n: number): string {
  const v = Math.round(n);
  if (v < 10_000) return comma(v);
  const eok = Math.floor(v / 1e8);
  const man = Math.floor((v % 1e8) / 1e4);
  const rest = v % 1e4;
  const parts: string[] = [];
  if (eok) parts.push(`${comma(eok)}억`);
  if (man) parts.push(`${comma(man)}만`);
  if (!eok && rest) parts.push(comma(rest));
  return parts.join(' ');
}

/** 3.5cm · 1.7m · 232m · 8.8km · 14만 3,430km */
export function fmtHeight(m: number): string {
  if (m < 1) return `${+(m * 100).toFixed(1)}cm`;
  if (m < 10) return `${+m.toFixed(1)}m`;
  if (m < 1000) return `${Math.round(m)}m`;
  const km = m / 1000;
  if (km < 10) return `${+km.toFixed(1)}km`;
  return `${fmtCount(km)}km`;
}

export function simErrors(s: SimScript): string[] {
  const errs: string[] = [];
  s.question.forEach((q, i) => {
    if (q.length > QUESTION_MAX)
      errs.push(`질문 ${i + 1}줄이 ${q.length}자예요 (${QUESTION_MAX}자까지)`);
  });
  if (s.sources.length < 2) errs.push('출처는 2개 이상 적어요');
  if (s.assume.length < 1) errs.push('가정·연출을 적어요 (assume)');
  for (const [name, leg] of [
    ['climb', s.climb],
    ['twist', s.twist],
  ] as const) {
    [...leg.stops, leg.target].forEach((st) => {
      if (st.label.length > LABEL_MAX)
        errs.push(`랜드마크 이름 "${st.label}"이 ${LABEL_MAX}자를 넘어요`);
    });
    leg.stops.forEach((st, i) => {
      if (i && st.at <= leg.stops[i - 1]!.at)
        errs.push(`${name} 랜드마크 순서가 높이순이 아니에요`);
    });
    if (!leg.finale) errs.push(`${name} 결론(finale)이 비었어요`);
  }
  if (!s.twist.question) errs.push('두 번째 질문(twist.question)이 비었어요');
  if (!s.ask) errs.push('끝 질문(ask)이 비었어요');
  return errs;
}
