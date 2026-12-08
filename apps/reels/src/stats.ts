/**
 * How many people watched each reel, per app (#321). Kept as a hidden line in the reel's GitHub
 * release body (`<!-- reel-stats {...} -->`), so there is no database: hq reads the same line
 * (apps/hq/src/shared/reels.ts) and shows it on the reel's card.
 */
export const STAT_APPS = ['youtube', 'instagram', 'tiktok'] as const;
export type StatApp = (typeof STAT_APPS)[number];
export type Views = Partial<Record<StatApp, number>>;
export type Stats = Views & { at: string };

const LINE = /<!-- reel-stats (\{.*?\}) -->\n?/;

export function readStats(body: string): Stats | null {
  const m = LINE.exec(body);
  if (!m) return null;
  try {
    const x = JSON.parse(m[1]!) as Record<string, unknown>;
    if (typeof x.at !== 'string') return null;
    const out: Stats = { at: x.at };
    for (const app of STAT_APPS) {
      const v = x[app];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[app] = Math.round(v);
    }
    return out;
  } catch {
    return null;
  }
}

/** The body with the new numbers merged over the old ones (apps not given keep their count). */
export function withStats(body: string, views: Views, at: string): string {
  const merged: Stats = { ...(readStats(body) ?? {}), ...views, at };
  const ordered: Record<string, unknown> = {};
  for (const app of STAT_APPS) if (merged[app] !== undefined) ordered[app] = merged[app];
  ordered.at = at;
  const line = `<!-- reel-stats ${JSON.stringify(ordered)} -->\n`;
  const rest = body.replace(LINE, '');
  // Just before the reel meta line, or at the end.
  const meta = rest.indexOf('<!-- reel {');
  return meta >= 0 ? rest.slice(0, meta) + line + rest.slice(meta) : `${rest.trimEnd()}\n\n${line}`;
}

/** "youtube=1200 tiktok=1.2만 instagram=3.4k" → numbers. */
export function parseStatsArgs(args: string[]): Views {
  const out: Views = {};
  for (const arg of args) {
    const [app, raw = ''] = arg.split('=');
    if (!(STAT_APPS as readonly string[]).includes(app ?? ''))
      throw new Error(`플랫폼은 ${STAT_APPS.join('·')} 중 하나예요: ${arg}`);
    const m = /^(\d+(?:\.\d+)?)(만|k|K)?$/.exec(raw.replace(/,/g, ''));
    if (!m) throw new Error(`조회수는 0 이상의 숫자로 써 주세요: ${arg}`);
    const unit = m[2] === '만' ? 10_000 : m[2] ? 1_000 : 1;
    out[app as StatApp] = Math.round(Number(m[1]) * unit);
  }
  return out;
}
