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

/** PC and cloud runs for the same slot start within minutes of each other (#547). */
const SLOT_MS = 40 * 60_000;

/**
 * Why an automatic reel must not be published now, or null when it may (#547): today already has
 * `perDay`, or another reel went out in the last 40 minutes (the same slot was filled).
 * App requests skip this check.
 */
export function publishBlock(list: RecentReel[], now: Date, perDay: number): string | null {
  const today = madeToday(list, now);
  if (today >= perDay) return `오늘 ${today}개를 이미 올렸어요 (계획 ${perDay}개)`;
  const recent = list.find((r) => {
    const age = now.getTime() - Date.parse(r.at);
    return age >= 0 && age < SLOT_MS;
  });
  return recent ? `같은 시간대에 이미 올렸어요: ${recent.title}` : null;
}
