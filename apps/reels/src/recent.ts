/** What the daily run checks before picking a topic: reels already published (GitHub releases). */
export interface RawRelease {
  tag_name: string;
  name: string | null;
  created_at: string;
  /** When the release was published; created_at is the tagged commit's time (#360). */
  published_at?: string | null;
}

export interface RecentReel {
  title: string;
  at: string;
  format: string;
}

const DAY = 86_400_000;
const kstDay = (t: number) => new Date(t + 9 * 3_600_000).toISOString().slice(0, 10);

/** Reels from the last `days` days, newest first. */
export function recentReels(releases: RawRelease[], now: Date, days: number): RecentReel[] {
  const since = now.getTime() - days * DAY;
  return releases
    .filter((r) => r.tag_name.startsWith('reels/'))
    .map((r) => ({
      title: r.name ?? r.tag_name,
      at: r.published_at ?? r.created_at,
      format: r.tag_name.split('-').pop() ?? '',
    }))
    .filter((r) => Date.parse(r.at) >= since)
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** How many reels were made on today's Korean calendar day. */
export function madeToday(list: RecentReel[], now: Date): number {
  const today = kstDay(now.getTime());
  return list.filter((r) => kstDay(Date.parse(r.at)) === today).length;
}
