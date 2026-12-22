/**
 * The reels channel's running numbers (#423), written daily by apps/reels `ops:report` as
 * `ops.json` on the `reels-ops` release (format: apps/reels/src/cli/ops-report.ts). hq only reads
 * it; anything unexpected is dropped rather than shown.
 */
import type { RawRelease } from './reels.ts';

export const OPS_TAG = 'reels-ops';
export const JOURNAL_URL = 'https://github.com/supersfel/mingdom/issues/424';

export interface OpsGate {
  label: string;
  subs: number;
  views: number;
  hours: number;
  met: boolean;
  etaDays: number | null;
}

export interface OpsVideo {
  id: string;
  tag: string;
  title: string;
  format: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  /** Average share of the video watched, 0-100+ (Analytics, 2-3 days late). */
  avgViewPct: number;
}
export interface OpsDecision {
  date: string;
  decision: string;
  why: string;
}

export interface ChannelOps {
  updatedAt: string;
  subs: number;
  views90: number;
  watchHours365: number;
  subsPerDay: number;
  viewsPerDay: number;
  gates: OpsGate[];
  findings: string[];
  perDay: number;
  formats: { format: string; share: number }[];
  experiments: string[];
  last: OpsDecision | null;
  /** Per uploaded video, most viewed first (#321). */
  videos: OpsVideo[];
  /** Decisions, newest first (strategy.json log). */
  log: OpsDecision[];
}

const VIDEOS_MAX = 1000;
const VIDEO_ID = /^[\w-]{6,20}$/;
const text = (x: unknown, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');

function decision(x: unknown): OpsDecision | null {
  const d = obj(x);
  return d &&
    typeof d.date === 'string' &&
    typeof d.decision === 'string' &&
    typeof d.why === 'string'
    ? { date: d.date.slice(0, 10), decision: text(d.decision), why: text(d.why, 400) }
    : null;
}

function videos(x: unknown): OpsVideo[] {
  if (!Array.isArray(x)) return [];
  return (
    x
      .flatMap((v) => {
        const o = obj(v);
        if (!o || typeof o.id !== 'string' || !VIDEO_ID.test(o.id)) return [];
        return [
          {
            id: o.id,
            tag: text(o.tag),
            title: text(o.title),
            format: text(o.format, 20),
            publishedAt: text(o.publishedAt, 10),
            views: num(o.views),
            likes: num(o.likes),
            comments: num(o.comments),
            avgViewPct: num(o.avgViewPct),
          },
        ];
      })
      .sort((a, b) => b.views - a.views)
      // The totals add these up, so the cap must stay far above what the channel has (#730).
      .slice(0, VIDEOS_MAX)
  );
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x && typeof x === 'object' ? (x as Obj) : null);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const share = (x: unknown) => Math.min(1, Math.max(0, num(x)));
const strs = (x: unknown) =>
  Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').slice(0, 8) : [];

export function toChannelOps(raw: unknown): ChannelOps | null {
  const r = obj(raw);
  const c = obj(r?.channel);
  if (!r || !c) return null;
  const pace = obj(c.pace) ?? {};
  const s = obj(r.strategy) ?? {};
  const formats = obj(s.formats) ?? {};
  const last = obj(s.last);
  return {
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : '',
    subs: num(c.subs),
    views90: num(c.views90),
    watchHours365: num(c.watchHours365),
    subsPerDay: num(pace.subsPerDay),
    viewsPerDay: num(pace.viewsPerDay),
    gates: (Array.isArray(r.ypp) ? r.ypp : []).flatMap((g) => {
      const x = obj(g);
      if (!x || typeof x.label !== 'string') return [];
      return [
        {
          label: x.label,
          subs: share(x.subs),
          views: share(x.views),
          hours: share(x.hours),
          met: x.met === true,
          etaDays: typeof x.etaDays === 'number' && x.etaDays >= 0 ? x.etaDays : null,
        },
      ];
    }),
    findings: strs(r.findings),
    perDay: Math.max(1, Math.round(num(s.perDay))),
    formats: Object.entries(formats)
      .map(([format, v]) => ({ format, share: share(v) }))
      .filter((f) => f.share > 0)
      .sort((a, b) => b.share - a.share),
    experiments: strs(s.experiments),
    last:
      last &&
      typeof last.date === 'string' &&
      typeof last.decision === 'string' &&
      typeof last.why === 'string'
        ? { date: last.date, decision: last.decision, why: last.why }
        : null,
    videos: videos(r.videos),
    log: [decision(s.last)].filter((d): d is OpsDecision => d !== null),
  };
}

/**
 * strategy.json is written by every decision while ops.json only by the daily report, so the plan
 * and decision log come from strategy.json when it reads well.
 */
export function withStrategy(ops: ChannelOps, raw: unknown): ChannelOps {
  const s = obj(raw);
  if (!s) return ops;
  const out = { ...ops };
  if (typeof s.perDay === 'number' && Number.isFinite(s.perDay))
    out.perDay = Math.min(3, Math.max(1, Math.round(s.perDay)));
  const formats = obj(s.formats);
  if (formats)
    out.formats = Object.entries(formats)
      .map(([format, v]) => ({ format, share: share(v) }))
      .filter((f) => f.share > 0)
      .sort((a, b) => b.share - a.share);
  if (Array.isArray(s.experiments)) out.experiments = strs(s.experiments);
  if (Array.isArray(s.log)) {
    const log = s.log
      .map(decision)
      .filter((d): d is OpsDecision => d !== null)
      .reverse()
      .slice(0, 10);
    if (log.length) {
      out.log = log;
      out.last = log[0]!;
    }
  }
  return out;
}

/** Download address of strategy.json on the same release. */
export function strategyAssetUrl(releases: RawRelease[]): string | null {
  const rel = releases.find((r) => r.tag_name === OPS_TAG);
  return rel?.assets.find((a) => a.name === 'strategy.json')?.browser_download_url ?? null;
}

/** Download address of ops.json among the releases hq already loads. */
export function opsAssetUrl(releases: RawRelease[]): string | null {
  const rel = releases.find((r) => r.tag_name === OPS_TAG);
  return rel?.assets.find((a) => a.name === 'ops.json')?.browser_download_url ?? null;
}

const FAR_DAYS = 730;

export function etaLabel(g: Pick<OpsGate, 'met' | 'etaDays'>): string {
  if (g.met) return '조건 충족';
  // Past two years ("약 932개월 뒤") a number only discourages (#607).
  if (g.etaDays === null || g.etaDays > FAR_DAYS) return '지금 속도로는 아직 멀어요';
  if (g.etaDays < 60) return `약 ${g.etaDays}일 뒤`;
  return `약 ${Math.round(g.etaDays / 30)}개월 뒤`;
}
