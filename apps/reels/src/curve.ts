/** Enough videos after a change to compare medians (the rule in reels-style). */
const ENOUGH_VIDEOS = 5;
/** Below this many counted views one curve is mostly noise. */
const ENOUGH_VIEWS = 100;
/** Fewer videos than this and a rank correlation is luck. */
const ENOUGH_TO_RANK = 10;

export interface CurveVideo {
  title: string;
  uploadedAt: string;
  views?: number | undefined;
  engaged?: number | undefined;
  counted?: number | undefined;
  /** [elapsedVideoTimeRatio, audienceWatchRatio, relativeRetentionPerformance] */
  rows: number[][];
}
export interface Change {
  name: string;
  /** Videos uploaded from here on have it. */
  at: string;
}
export interface Shape {
  /** Share of the viewers at 6% who are gone by 26% (about 3 to 14 seconds). */
  fall: number;
  /** Rank among videos of similar length over that stretch: 0.5 is the middle, 1 the best. */
  peers: number;
  /** Viewers in the last 10% against those at 80%. */
  end: number;
}

const mean = (xs: number[]) => xs.reduce((t, x) => t + x, 0) / xs.length;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};
/** 1.5 for the 2nd and 3rd of a tie, so equal values rank equally. */
const ranks = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return xs.map((x) => (s.indexOf(x) + s.lastIndexOf(x)) / 2);
};
/** Spearman's: 1 when both rise together, -1 when one falls, null when either never changes. */
export function rankCorrelation(xs: number[], ys: number[]): number | null {
  const [a, b] = [ranks(xs), ranks(ys)];
  const [ma, mb] = [mean(a), mean(b)];
  const sum = (f: (i: number) => number) => a.reduce((t, _, i) => t + f(i), 0);
  const spread = sum((i) => (a[i]! - ma) ** 2) * sum((i) => (b[i]! - mb) ** 2);
  return spread ? sum((i) => (a[i]! - ma) * (b[i]! - mb)) / Math.sqrt(spread) : null;
}
const percent = (x: number) => `${Math.round(x * 100)}%`;

export function shape(rows: number[][]): Shape | null {
  const at = (ratio: number) => rows.find(([r]) => r! >= ratio - 1e-9)?.[1];
  const [early, later, late] = [at(0.06), at(0.26), at(0.8)];
  const last = rows.filter(([r]) => r! > 0.9 + 1e-9).map((r) => r[1]!);
  if (!early || later === undefined || !late || !last.length) return null;
  const stretch = rows.filter(([r]) => r! >= 0.06 - 1e-9 && r! <= 0.26 + 1e-9);
  return {
    fall: 1 - later / early,
    peers: mean(stretch.map((r) => r[2]!)),
    end: mean(last) / late,
  };
}

export function curveReport(videos: CurveVideo[], changes: Change[]): string {
  const measured = videos.flatMap((v) => {
    const s = shape(v.rows);
    return s && v.counted ? [{ ...v, ...s, stay: (v.engaged ?? 0) / v.counted }] : [];
  });
  const lines = measured.map(
    (v) =>
      `- ${v.title}\n  본 비율 ${percent(v.stay)} · 초반 감소 ${percent(v.fall)} · 또래 순위 ${v.peers.toFixed(2)} · 끝 ${percent(v.end)}` +
      (v.counted! < ENOUGH_VIEWS ? ` · 표본이 적어 비교에서 뺐어요 (${v.counted})` : ''),
  );
  const waiting = videos.length - measured.length;
  if (waiting) lines.push(`- 분석 전 ${waiting}편 (유튜브가 2~3일 늦게 줘요)`);

  const fair = measured.filter((v) => v.counted! >= ENOUGH_VIEWS);
  const seen = fair.filter((v) => v.views !== undefined);
  if (seen.length >= ENOUGH_TO_RANK) {
    const link = (label: string, of: (v: (typeof fair)[number]) => number) =>
      `${label} ${
        rankCorrelation(
          seen.map(of),
          seen.map((v) => v.views!),
        )?.toFixed(2) ?? '없음'
      }`;
    lines.push(
      '',
      `### 조회와의 순위 상관 (${seen.length}편)`,
      `${link('본 비율', (v) => v.stay)} · ${link('초반 감소', (v) => v.fall)} · ${link('끝', (v) => v.end)}`,
      '0에 가까운 숫자는 조회와 관계가 안 보여요. 실험은 관계가 보이는 숫자로 판단해요 (원인이라는 뜻은 아니에요)',
    );
  }
  for (const { name, at } of changes) {
    const isAfter = (v: CurveVideo) => Date.parse(v.uploadedAt) >= Date.parse(at);
    const before = fair.filter((v) => !isAfter(v));
    const after = fair.filter(isAfter);
    const pair = (label: string, of: (v: (typeof fair)[number]) => number) => {
      const show = (group: typeof fair) => (group.length ? percent(median(group.map(of))) : '없음');
      return `${label} ${show(before)} → ${show(after)}`;
    };
    lines.push(
      '',
      `### ${name}: 전 ${before.length}편 · 뒤 ${after.length}편`,
      `중앙값: ${pair('본 비율', (v) => v.stay)} · ${pair('초반 감소', (v) => v.fall)} · ${pair('끝', (v) => v.end)}`,
    );
    if (after.length < ENOUGH_VIDEOS)
      lines.push(`뒤가 ${ENOUGH_VIDEOS}편이 안 돼 아직 판단하지 않아요`);
  }
  return lines.join('\n');
}
