/**
 * "1년을 30초로 줄이면?" clock sims (#1017). A calendar runs January → December while dots
 * light up on a map of Korea and counters climb, all from official yearly totals — no assumed
 * sizes (the user, 2026-12-29: "몇 개월이 중점이어야", "신뢰성 있는 게 아니잖아").
 * Then a second year (the twist) runs faster for contrast.
 */

export interface ClockFlow {
  label: string;
  total: number;
  tone: 'birth' | 'death';
  /** What happens once, for "2분 4초마다 …": 아기 1명, 1명이 떠나요. */
  one: string;
}

export interface ClockLeg {
  year: number;
  flows: ClockFlow[];
  finale: string;
}

export interface ClockScript {
  kind: 'clock';
  title: string;
  question: [string, string];
  /** People per dot. */
  per: number;
  /** Counted in: 명, 쌍, 개. */
  unit: string;
  main: ClockLeg;
  twist: ClockLeg & { question: string };
  ask: string;
  /** Under the question, asking for a comment: "태어난 해를 댓글로 알려 주세요". */
  reply: string;
  /** Why it must not go out for now. */
  hold?: string;
  sources: string[];
  assume: string[];
}

export interface ClockPlan {
  mainStart: number;
  mainEnd: number;
  finaleEnd: number;
  twistStart: number;
  twistEnd: number;
  askStart: number;
  total: number;
}

/**
 * The rewind: the video opens on the finished, lit-up map and runs back to 1 January. An unlit map
 * with zeros was a dark, empty first frame, the kind viewers swiped away (#847, #1034).
 */
const INTRO = 1;
/** Seconds the year takes. The title and question promise this number (clockErrors checks). */
export const MAIN = 30;
const FINALE = 4.5;
const SWITCH = 2;
const TWIST = 9;
const HOLD = 4;
const ASK = 4.5;
export const QUESTION_MAX = 14;

export function planClock(_s: ClockScript): ClockPlan {
  const mainStart = INTRO;
  const mainEnd = mainStart + MAIN;
  const finaleEnd = mainEnd + FINALE;
  const twistStart = finaleEnd + SWITCH;
  const twistEnd = twistStart + TWIST;
  const askStart = twistEnd + HOLD;
  return { mainStart, mainEnd, finaleEnd, twistStart, twistEnd, askStart, total: askStart + ASK };
}

/**
 * Share of the year passed at time t: a gentle start and finish, steady in between. `running`
 * starts at full speed instead, for the opening of the video.
 */
export function progressAt(t: number, start: number, end: number, running = false): number {
  if (t <= start) return 0;
  if (t >= end) return 1;
  const x = (t - start) / (end - start);
  // Smoothstep on the first and last 6%, linear in the middle.
  const e = 0.06;
  if (running) {
    const speed = 1 / (1 - e / 2);
    return x > 1 - e ? 1 - (speed * (1 - x) * (1 - x)) / (2 * e) : x * speed;
  }
  if (x < e) return (x * x) / (2 * e) / (1 - e);
  if (x > 1 - e) return 1 - ((1 - x) * (1 - x)) / (2 * e) / (1 - e);
  return (x - e / 2) / (1 - e);
}

/** Share of the year still lit while the opening rewinds: 1 at t = 0, 0 once the year starts. */
export function rewindAt(t: number, mainStart: number): number {
  if (t <= 0) return 1;
  if (t >= mainStart) return 0;
  const x = t / mainStart;
  return 1 - x * x * (3 - 2 * x);
}

const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function dateOf(year: number, share: number): { month: number; day: number } {
  const days = leap(year) ? 366 : 365;
  let d = Math.min(days - 1, Math.floor(share * days));
  for (let m = 0; m < 12; m++) {
    const len = DAYS[m]! + (m === 1 && leap(year) ? 1 : 0);
    if (d < len) return { month: m + 1, day: d + 1 };
    d -= len;
  }
  return { month: 12, day: 31 };
}

/** "2분 4초": how often one happens across the year. */
export function every(total: number, year: number): string {
  const s = Math.round(((leap(year) ? 366 : 365) * 86400) / total);
  const m = Math.floor(s / 60);
  return m ? `${m}분 ${s % 60}초` : `${s}초`;
}

/** "2분 4초마다 아기 1명" · "1.7초마다 1명" · "1초마다 204개" */
export function rateLine(f: ClockFlow, year: number, unit: string): string {
  const seconds = ((leap(year) ? 366 : 365) * 86400) / f.total;
  if (seconds < 1) return `1초마다 ${Math.round(1 / seconds).toLocaleString('en-US')}${unit}`;
  return `${seconds < 10 ? `${+seconds.toFixed(1)}초` : every(f.total, year)}마다 ${f.one}`;
}

export function clockErrors(s: ClockScript, dots = 10_400): string[] {
  const errs: string[] = [];
  s.question.forEach((q, i) => {
    if (q.length > QUESTION_MAX)
      errs.push(`질문 ${i + 1}줄이 ${q.length}자예요 (${QUESTION_MAX}자까지)`);
  });
  for (const text of [s.title, ...s.question]) {
    const said = /(\d+)(분|초)(?:으)?로 줄이면/.exec(text);
    if (said && Number(said[1]) * (said[2] === '분' ? 60 : 1) !== MAIN)
      errs.push(`"${said[0]}"이라고 했는데 1년은 ${MAIN}초 동안 흘러요: ${text}`);
  }
  if (s.sources.length < 2) errs.push('출처는 2개 이상 적어요');
  if (!s.assume.length) errs.push('가정·연출을 적어요 (assume)');
  for (const leg of [s.main, s.twist]) {
    if (!leg.flows.length) errs.push(`${leg.year}년 흐름이 없어요`);
    for (const f of leg.flows) {
      const need = Math.ceil(f.total / s.per);
      if (need > dots)
        errs.push(
          `${leg.year}년 ${f.label}: 점 ${need}개가 필요한데 지도엔 ${dots}개예요 (per를 키워요)`,
        );
    }
    if (!leg.finale) errs.push(`${leg.year}년 결론(finale)이 비었어요`);
  }
  if (!s.twist.question) errs.push('두 번째 질문이 비었어요');
  if (!s.ask) errs.push('끝 질문(ask)이 비었어요');
  if (!s.reply) errs.push('댓글 부탁(reply)이 비었어요');
  return errs;
}
