/** Comparing our Shorts with other small channels on the same subject (#937). */
export interface BenchShort {
  id: string;
  title: string;
  channelId: string;
  channel: string;
  views: number;
  seconds: number;
  publishedAt: string;
}
export interface BenchChannel {
  channel: string;
  subs: number;
  count: number;
  median: number;
  best: BenchShort[];
  worst: BenchShort[];
}

/** YouTube is still handing out the first views before this. */
const SETTLED = 2 * 86400_000;
const LONGEST = 180;

export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length ? (s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2) : 0;
};

/** One lucky video says little: a channel is judged by the median of its settled Shorts. */
export function channelSummary(
  name: string,
  subs: number,
  uploads: BenchShort[],
  now: number,
): BenchChannel {
  const shorts = uploads
    .filter((v) => v.seconds <= LONGEST && now - Date.parse(v.publishedAt) > SETTLED)
    .sort((a, b) => b.views - a.views);
  const best = shorts.slice(0, 5);
  return {
    channel: name,
    subs,
    count: shorts.length,
    median: median(shorts.map((v) => v.views)),
    best,
    worst: shorts.slice(best.length).slice(-3),
  };
}
