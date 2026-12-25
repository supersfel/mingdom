/**
 * What popular Korean knowledge videos have in common (#776): length, chapters, title patterns and
 * views per subscriber, from the YouTube Data API. The long-form skill writes to these numbers.
 */
export interface BenchVideo {
  id: string;
  title: string;
  channel: string;
  views: number;
  subs: number;
  seconds: number;
  publishedAt: string;
  chapters: number;
}

export function isoSeconds(iso: string): number {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/** Chapter lines ("00:00 제목", "1:02:41 제목") in a description. */
export function chapters(description: string): { at: number; title: string }[] {
  const out: { at: number; title: string }[] = [];
  for (const line of description.split('\n')) {
    const m = /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s+(.+)$/.exec(line);
    if (!m) continue;
    out.push({
      at: Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]),
      title: m[4]!.trim(),
    });
  }
  return out;
}

const TRAITS: [string, RegExp][] = [
  ['왜', /왜/],
  ['이유', /이유/],
  ['물음표', /\?|까$|까\s/],
  ['숫자', /\d/],
  ['대비', /인데|vs|VS|보다|반면/],
  ['최상급', /가장|최초|최악|최고|유일/],
  ['충격·비밀', /충격|비밀|진실|몰랐던|아무도/],
  ['어떻게', /어떻게/],
];

export function titleTraits(title: string): string[] {
  return TRAITS.filter(([, re]) => re.test(title)).map(([t]) => t);
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)]! : 0;
};

export function summarize(list: BenchVideo[]) {
  const counts = new Map<string, number>();
  for (const v of list)
    for (const t of titleTraits(v.title)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return {
    count: list.length,
    medianMinutes: median(list.map((v) => v.seconds)) / 60,
    medianChapters: median(list.map((v) => v.chapters)),
    traits: [...counts]
      .map(([trait, n]) => ({ trait, share: n / list.length }))
      .sort((a, b) => b.share - a.share),
    top: list
      .map((v) => ({ ...v, viewsPerSub: v.subs ? v.views / v.subs : 0 }))
      .sort((a, b) => b.viewsPerSub - a.viewsPerSub),
  };
}
