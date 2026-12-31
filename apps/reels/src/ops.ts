/**
 * Running the reels channel as a business (#423, 사용자 2026-12-11: "스스로 올리고, 반응 보고,
 * 수익화 되는지 보고, 안 되면 이유 분석하고 주기 같은 것도 스스로 결정"). Pure helpers: the
 * monetization gates, progress toward them, what works across reels, and the strategy file the
 * weekly review changes. Network calls live in cli/ops-report.ts.
 */
import type { ReelFormat as Format } from './script.ts';
import { UPLOAD_GAP_MS } from './youtube.ts';

export const FORMATS: readonly Format[] = ['card', 'story', 'top3', 'toon', 'life', 'sim'];
export const FORMAT_LABEL: Record<Format, string> = {
  card: '이슈 정리',
  story: '썰',
  top3: 'TOP3',
  toon: '만화 썰',
  life: '실화 인물',
  sim: '숫자 시뮬레이션',
};

export interface Gate {
  id: 'expanded' | 'full';
  label: string;
  subs: number;
  /** Public uploads in the last 90 days (expanded gate only). */
  uploads90: number;
  shortsViews90: number;
  watchHours365: number;
}

/**
 * YouTube Partner Program gates, either Shorts views (90 days) or watch hours (365 days).
 * Sources (확인 2026-12-11): support.google.com/youtube/answer/72851 (now),
 * support.google.com/youtube/answer/13429240 (expanded), blog.youtube "YouTube Partner Program
 * updates 2027" (2026-08: new applicants from 2027-02-01 need 20M Shorts views or 8,000 hours).
 */
export function yppGates(date: string): Gate[] {
  const doubled = date >= '2027-02-01';
  return [
    {
      id: 'expanded',
      label: '팬 후원·쇼핑',
      subs: 500,
      uploads90: 3,
      shortsViews90: 3_000_000,
      watchHours365: 3000,
    },
    {
      id: 'full',
      label: '광고 수익',
      subs: 1000,
      uploads90: 0,
      shortsViews90: doubled ? 20_000_000 : 10_000_000,
      watchHours365: doubled ? 8000 : 4000,
    },
  ];
}

export interface ChannelMetrics {
  date: string;
  subs: number;
  uploads90: number;
  views90: number;
  /**
   * Views that went past the first moments. YouTube counts every start as a view, but the
   * partner program and pay use these (#749). Lags 2-3 days; missing when it could not be read.
   */
  engaged90?: number;
  watchHours365: number;
  /** Daily averages over the last 28 days. */
  pace: { subsPerDay: number; viewsPerDay: number; hoursPerDay: number };
}

export interface Progress {
  gate: Gate['id'];
  label: string;
  /** Shares of each bar, 0..1. */
  subs: number;
  views: number;
  hours: number;
  met: boolean;
  /** Days until the gate at the current pace; null when it never gets there. */
  etaDays: number | null;
}

const share = (have: number, need: number) => (need <= 0 ? 1 : Math.min(1, have / need));
const daysTo = (have: number, need: number, perDay: number) =>
  have >= need ? 0 : perDay > 0 ? Math.ceil((need - have) / perDay) : Infinity;

export function yppProgress(m: ChannelMetrics, g: Gate): Progress {
  // Views that count toward the gate, and their pace scaled the same way.
  const views = m.engaged90 ?? m.views90;
  const perDay = m.views90 > 0 ? m.pace.viewsPerDay * (views / m.views90) : m.pace.viewsPerDay;
  const viewsOk = views >= g.shortsViews90;
  const hoursOk = m.watchHours365 >= g.watchHours365;
  const met = m.subs >= g.subs && m.uploads90 >= g.uploads90 && (viewsOk || hoursOk);
  // A rough line: rolling windows also drop old days, so this is optimistic early on.
  const eta = Math.max(
    daysTo(m.subs, g.subs, m.pace.subsPerDay),
    Math.min(
      daysTo(views, g.shortsViews90, perDay),
      daysTo(m.watchHours365, g.watchHours365, m.pace.hoursPerDay),
    ),
  );
  return {
    gate: g.id,
    label: g.label,
    subs: share(m.subs, g.subs),
    views: share(views, g.shortsViews90),
    hours: share(m.watchHours365, g.watchHours365),
    met,
    etaDays: met ? 0 : Number.isFinite(eta) ? eta : null,
  };
}

/** A YouTube Analytics result table → one record per row. */
export function rowsFromReport(json: unknown): Record<string, string | number>[] {
  const t = json as { columnHeaders?: { name?: unknown }[]; rows?: unknown[][] } | null;
  if (!t || !Array.isArray(t.columnHeaders) || !Array.isArray(t.rows)) return [];
  const names = t.columnHeaders.map((h) => String(h.name ?? ''));
  return t.rows.map((row) =>
    Object.fromEntries(
      names.map((n, i) => {
        const v = row[i];
        return [n, typeof v === 'number' ? v : String(v ?? '')];
      }),
    ),
  );
}

export interface VideoPerf {
  id: string;
  tag: string;
  title: string;
  format: Format;
  publishedAt: string;
  /** Full upload time, to tell back-to-back uploads (#656) from unexplained no-shows (#673). */
  uploadedAt?: string;
  ageDays: number;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  /** Average share of the reel watched; over 100 means people watched it again. */
  avgViewPct: number;
  avgViewSec: number;
  subsGained: number;
  /** Views that stayed past the first moments (Analytics engagedViews); missing until known. */
  engaged?: number;
  /** Analytics' own view count, the base for `engaged` (live counts run 2-3 days ahead). */
  counted?: number;
}

export interface Analysis {
  byFormat: { format: Format; count: number; medianViews: number; medianViewPct: number }[];
  best: VideoPerf[];
  worst: VideoPerf[];
  findings: string[];
}

/** Reels younger than this are still being shown to people; judging them is noise. */
const MATURE_DAYS = 2;
const MIN_SAMPLE = 5;

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};
const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * A Short a day old with next to no views was never put in anyone's feed (#552: public,
 * processed, same metadata as the rest, yet 1 view). It says nothing about the format or the
 * hook, so it is reported on its own and left out of every comparison. "Next to no" is relative
 * to the channel (#554: 2 views while the rest got 500+): at most 2% of the median of videos a
 * day old or more, and never below 1 view.
 */
const UNSERVED_FLOOR = 1;
const UNSERVED_SHARE = 0.02;
export function unservedLimit(videos: VideoPerf[]): number {
  const views = videos.filter((v) => v.ageDays >= 1).map((v) => v.views);
  return Math.max(UNSERVED_FLOOR, Math.floor(median(views) * UNSERVED_SHARE));
}

/** 이/가 after a word: 가 when its last sound has no final consonant. */
export function subjectParticle(word: string): '이' | '가' {
  const last = word.trim().at(-1) ?? '';
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? '이' : '가';
  // Digits read in Sino-Korean: 영·일·삼·육·칠·팔·십 end in a consonant, 이·사·오·구 do not.
  if (/[013678]/.test(last)) return '이';
  return '가';
}

/** Whether another reel went up within the upload gap of this one, before or after (#656). */
function uploadedNextToAnother(v: VideoPerf, all: VideoPerf[]): boolean {
  const t = Date.parse(v.uploadedAt ?? '');
  if (!Number.isFinite(t)) return false;
  return all.some((o) => {
    if (o === v) return false;
    const u = Date.parse(o.uploadedAt ?? '');
    return Number.isFinite(u) && Math.abs(u - t) < UPLOAD_GAP_MS;
  });
}

/** A reel usually has dozens of views within two hours; none at all by now is worth a look (#992). */
const ZERO_VIEW_MS = 6 * 3_600_000;

/**
 * `formats` is the strategy's share per format. With it, advice looks only at formats we still
 * make (#1133): dropped ones kept asking for changes nobody could make. `byFormat`, best and worst
 * still cover everything.
 */
export function analyzeVideos(
  videos: VideoPerf[],
  now = new Date(),
  formats?: Strategy['formats'],
): Analysis {
  const limit = unservedLimit(videos);
  const isUnserved = (v: VideoPerf) => v.ageDays >= 1 && v.views <= limit;
  const unserved = videos.filter(isUnserved);
  const mature = videos.filter((v) => v.ageDays >= MATURE_DAYS && !isUnserved(v));
  const isMade = (format: Format) => !formats || formats[format] > 0;
  const current = mature.filter((v) => isMade(v.format));
  const byFormat = FORMATS.map((format) => {
    const vs = mature.filter((v) => v.format === format);
    return {
      format,
      count: vs.length,
      medianViews: median(vs.map((v) => v.views)),
      medianViewPct: round1(median(vs.map((v) => v.avgViewPct))),
    };
  }).filter((f) => f.count > 0);
  const ranked = [...mature].sort((a, b) => b.views - a.views);
  const findings: string[] = [];

  if (unserved.length) {
    const crowded = unserved.filter((v) => uploadedNextToAnother(v, videos));
    const unknown = unserved.filter((v) => !crowded.includes(v));
    const parts: string[] = [];
    if (crowded.length)
      parts.push(
        `다른 영상과 2시간 안에 붙여 올린 것 ${crowded.length}개 (이제 업로드 간격을 지켜요, #656)`,
      );
    if (unknown.length) {
      const titles = unknown.map((v) => `「${v.title}」`).join(', ');
      parts.push(
        `${crowded.length ? '원인 모를 것' : '영상'} ${unknown.length}개: ${titles}. 스튜디오에서 제한·저작권 표시를 확인해요`,
      );
    }
    findings.push(
      `노출이 안 된 영상 ${unserved.length}개 (하루 넘게 조회 ${limit} 이하, 비교에서는 뺐어요): ${parts.join(' · ')}.`,
    );
  }
  const zero = videos.filter(
    (v) =>
      v.ageDays < 1 &&
      v.views === 0 &&
      now.getTime() - Date.parse(v.uploadedAt ?? '') >= ZERO_VIEW_MS,
  );
  if (zero.length)
    findings.push(
      `올린 지 6시간이 넘도록 조회 0회예요: ${zero.map((v) => `「${v.title}」`).join(', ')}. 올린 시각과 스튜디오 제한 표시를 봐요 (#992).`,
    );
  if (current.length < MIN_SAMPLE) {
    findings.push(
      `아직 ${MATURE_DAYS}일 지난 영상이 ${current.length}개라 판단하기 일러요 (최소 ${MIN_SAMPLE}개). 주기·형식은 그대로 두고 데이터를 모아요.`,
    );
  }
  const watched = current.filter((v) => v.engaged !== undefined);
  const starts = watched.reduce((t, v) => t + (v.counted ?? v.views), 0);
  if (watched.length >= MIN_SAMPLE && starts > 0) {
    const stay = watched.reduce((t, v) => t + v.engaged!, 0) / starts;
    if (stay < 0.5)
      findings.push(
        `본 사람 비율 ${Math.round(stay * 100)}%: 나머지는 첫 화면에서 바로 넘겼어요. 비중·투표보다 첫 화면(사진·첫 문장)을 먼저 바꿔요.`,
      );
  }
  if (current.length) {
    const pct = median(current.map((v) => v.avgViewPct));
    if (pct < 70)
      findings.push(
        `시청 지속률 중앙값 ${round1(pct)}%: 앞부분에서 넘겨요. 첫 2초 훅·첫 장면을 바꿔 봐요.`,
      );
    else if (pct >= 100)
      findings.push(`시청 지속률 중앙값 ${round1(pct)}%: 다시 보는 사람이 많아요. 길이를 지켜요.`);
    const views = median(current.map((v) => v.views));
    if (views < 300)
      findings.push(
        `조회수 중앙값 ${Math.round(views)}회: 노출이 거의 안 돼요. 첫 시청자 반응(지속률·좋아요)과 제목을 점검해요.`,
      );
    const comments = current.reduce((n, v) => n + v.comments, 0);
    const total = current.reduce((n, v) => n + v.views, 0);
    if (total >= 1000 && comments / total < 0.002)
      findings.push('댓글이 적어요 (조회 1,000회당 2개 미만). 투표 질문을 더 갈리게 써 봐요.');
  }
  const eligible = byFormat.filter((f) => isMade(f.format) && f.count >= 2 && f.medianViews > 0);
  if (eligible.length >= 2) {
    const sorted = [...eligible].sort((a, b) => b.medianViews - a.medianViews);
    const top = sorted[0]!;
    const low = sorted.at(-1)!;
    const ratio = top.medianViews / low.medianViews;
    if (ratio >= 1.5)
      findings.push(
        `${FORMAT_LABEL[top.format]}${subjectParticle(FORMAT_LABEL[top.format])} ${FORMAT_LABEL[low.format]}보다 조회 ${ratio.toFixed(1)}배예요. 비중을 늘려요.`,
      );
  }
  return { byFormat, best: ranked.slice(0, 3), worst: ranked.slice(-3).reverse(), findings };
}

export interface StrategyEntry {
  date: string;
  decision: string;
  why: string;
}

export interface Strategy {
  /** Auto reels per day. Capped at 3: YouTube's repetitive/mass-produced policy works per channel. */
  perDay: number;
  /** Share of each format, sums to 1. */
  formats: Record<Format, number>;
  /** What we are trying now and how we will judge it. */
  experiments: string[];
  log: StrategyEntry[];
}

export const DEFAULT_STRATEGY: Strategy = {
  perDay: 1,
  // TOP3 out (사용자 2026-12-15 + 조회 244·1회): one story with a hook holds people.
  formats: { story: 0.8, card: 0.2, top3: 0, toon: 0, life: 0, sim: 0 },
  experiments: [],
  log: [],
};
const MAX_PER_DAY = 3;

export function readStrategy(json: unknown): { strategy: Strategy; errors: string[] } {
  const errors: string[] = [];
  const x = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  if (json === null || typeof json !== 'object') errors.push('strategy.json이 객체가 아니에요');

  let perDay = DEFAULT_STRATEGY.perDay;
  if (
    Number.isInteger(x.perDay) &&
    (x.perDay as number) >= 1 &&
    (x.perDay as number) <= MAX_PER_DAY
  )
    perDay = x.perDay as number;
  else if (x.perDay !== undefined) errors.push(`perDay는 1~${MAX_PER_DAY} 정수예요`);

  let formats = DEFAULT_STRATEGY.formats;
  const raw = (x.formats ?? {}) as Record<string, unknown>;
  const weights = FORMATS.map((f) => (typeof raw[f] === 'number' ? (raw[f] as number) : 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  if (weights.every((w) => w >= 0) && sum > 0)
    formats = Object.fromEntries(
      FORMATS.map((f, i) => [f, weights[i]! / sum]),
    ) as Strategy['formats'];
  else if (x.formats !== undefined) errors.push('formats는 0 이상 비중이고 합이 0보다 커야 해요');

  const experiments = Array.isArray(x.experiments)
    ? x.experiments.filter((e): e is string => typeof e === 'string')
    : [];
  const log = Array.isArray(x.log)
    ? x.log.filter(
        (e): e is StrategyEntry =>
          !!e &&
          typeof (e as StrategyEntry).date === 'string' &&
          typeof (e as StrategyEntry).decision === 'string' &&
          typeof (e as StrategyEntry).why === 'string',
      )
    : [];
  return { strategy: { perDay, formats, experiments, log }, errors };
}

export interface HistoryEntry {
  date: string;
  subs: number;
  views: number;
  views90: number;
}
const HISTORY_MAX = 400;

export function appendHistory(history: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [...history.filter((h) => h.date !== entry.date), entry].slice(-HISTORY_MAX);
}

export interface OpsSummary {
  updatedAt: string;
  channel: ChannelMetrics;
  ypp: Progress[];
  findings: string[];
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const n = (x: number) => Math.round(x).toLocaleString('ko-KR');

/** Short Korean summary for the weekly review comment and the daily log. */
export function reportMarkdown(r: OpsSummary): string {
  const c = r.channel;
  const lines = [
    `### 릴스 채널 ${r.updatedAt}`,
    `- 구독자 ${n(c.subs)} · 최근 90일 조회 ${n(c.views90)} · 시청 ${n(c.watchHours365)}시간(1년) · 90일 업로드 ${c.uploads90}개`,
    `- 하루 평균(28일): 구독 +${c.pace.subsPerDay.toFixed(1)} · 조회 ${n(c.pace.viewsPerDay)}`,
    ...r.ypp.map(
      (p) =>
        `- ${p.label}: 구독 ${pct(p.subs)} · 쇼츠 조회 ${pct(p.views)} · 시청시간 ${pct(p.hours)} → ${
          p.met
            ? '조건 충족'
            : p.etaDays === null
              ? '지금 속도로는 도달 못 해요'
              : `약 ${p.etaDays}일 뒤`
        }`,
    ),
    '',
    ...r.findings.map((f) => `- ${f}`),
  ];
  return lines.join('\n');
}

export interface Decision {
  perDay?: number;
  formats?: Record<Format, number>;
  experiments?: string[];
  decision: string;
  why: string;
}

/** `ops:decide --per-day 2 --formats story=0.6,card=0.3,top3=0.1 --experiment … --decision … --why …` */
export function parseDecide(args: string[]): Decision {
  const get = (flag: string) => {
    const vals: string[] = [];
    args.forEach((a, i) => {
      if (a === flag && args[i + 1] !== undefined) vals.push(args[i + 1]!);
    });
    return vals;
  };
  const decision = get('--decision')[0];
  const why = get('--why')[0];
  if (!decision || !why) throw new Error('--decision(무엇을)과 --why(근거)가 필요해요');
  const out: Decision = { decision, why };
  const perDay = get('--per-day')[0];
  if (perDay !== undefined) out.perDay = Number(perDay);
  const formats = get('--formats')[0];
  if (formats !== undefined) {
    const f = { card: 0, story: 0, top3: 0, toon: 0, life: 0, sim: 0 } as Record<Format, number>;
    for (const part of formats.split(',')) {
      const [k = '', v = ''] = part.split('=');
      if (!(FORMATS as readonly string[]).includes(k)) throw new Error(`모르는 형식이에요: ${k}`);
      f[k as Format] = Number(v);
    }
    out.formats = f;
  }
  const experiments = get('--experiment');
  if (experiments.length) out.experiments = experiments;
  return out;
}

/** The strategy after a decision: unset parts stay, values are clamped by readStrategy. */
export function applyDecision(s: Strategy, d: Decision, date: string): Strategy {
  const perDay =
    d.perDay === undefined ? s.perDay : Math.min(MAX_PER_DAY, Math.max(1, Math.round(d.perDay)));
  return readStrategy({
    perDay,
    formats: d.formats ?? s.formats,
    experiments: d.experiments ?? s.experiments,
    log: [...s.log, { date, decision: d.decision, why: d.why }].slice(-100),
  }).strategy;
}

/* ───────────── Live counts (#430) ───────────── */

/**
 * Analytics lags 2-3 days; the Data API's videos.list counts are near real time. Each count is the
 * larger of the two, so a fresh hit never shows as 0.
 */
export function withLive<T extends { views: number; likes: number; comments: number }>(
  analytics: T,
  live: { views: number; likes: number; comments: number } | undefined,
): T {
  if (!live) return analytics;
  return {
    ...analytics,
    views: Math.max(analytics.views, live.views),
    likes: Math.max(analytics.likes, live.likes),
    comments: Math.max(analytics.comments, live.comments),
  };
}

/**
 * Comments by viewers only (#534): YouTube counts our own first comment (#496) and replies too.
 * `counts` comes from the channel's comment list (`viewerComments`); when it covers every thread
 * (`complete`), a video missing from it has none. Without the list, the raw count less our seed.
 */
export function viewerOnly<T extends { id: string; comments: number }>(
  video: T,
  counts: Record<string, number> | null,
  complete: boolean,
  seeded: boolean,
): T {
  if (counts && (video.id in counts || complete))
    return { ...video, comments: counts[video.id] ?? 0 };
  return { ...video, comments: Math.max(0, video.comments - (seeded ? 1 : 0)) };
}

const dayNum = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / 86_400_000);

/** Channel views and pace, lifted to the live video totals while Analytics catches up. */
export function liveChannel(
  m: ChannelMetrics,
  videos: { views: number; publishedAt: string }[],
): ChannelMetrics {
  const today = dayNum(m.date);
  const within = (days: number) =>
    videos.filter((v) => today - dayNum(v.publishedAt) < days).reduce((s, v) => s + v.views, 0);
  const first = Math.min(...videos.map((v) => dayNum(v.publishedAt)), today);
  const span = Math.min(28, today - first + 1);
  const livePace = within(28) / span;
  return {
    ...m,
    views90: Math.max(m.views90, within(90)),
    pace: { ...m.pace, viewsPerDay: Math.max(m.pace.viewsPerDay, livePace) },
  };
}
