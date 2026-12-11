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
  last: { date: string; decision: string; why: string } | null;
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
  };
}

/** Download address of ops.json among the releases hq already loads. */
export function opsAssetUrl(releases: RawRelease[]): string | null {
  const rel = releases.find((r) => r.tag_name === OPS_TAG);
  return rel?.assets.find((a) => a.name === 'ops.json')?.browser_download_url ?? null;
}

export function etaLabel(g: Pick<OpsGate, 'met' | 'etaDays'>): string {
  if (g.met) return '조건 충족';
  if (g.etaDays === null) return '지금 속도로는 아직 멀어요';
  if (g.etaDays < 60) return `약 ${g.etaDays}일 뒤`;
  return `약 ${Math.round(g.etaDays / 30)}개월 뒤`;
}
