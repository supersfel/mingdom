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
/** The Korean calendar day of a time in ms. */
export const kstDay = (t: number) => new Date(t + 9 * 3_600_000).toISOString().slice(0, 10);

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

const sameTitle = (t: string) => t.replace(/\s+/g, ' ').trim();

/**
 * Why this script must not be published, or null (#691): a reel with the same title already went
 * out. A run stuck in `queued` can wake up after its retry posted, even in a later slot — and app
 * requests skip `publishBlock` — so this check runs for every publish.
 */
export function duplicateBlock(list: RecentReel[], title: string): string | null {
  const key = sameTitle(title);
  const hit = list.find((r) => sameTitle(r.title) === key);
  return hit ? `같은 제목을 이미 올렸어요: ${hit.title}` : null;
}

/**
 * The slot an automatic reel belongs to (#638): KST day + 1 (before 11:00), 2 (before 16:00) or 3.
 * PC and cloud runs of one slot get the same key, so only the first to claim it may publish.
 */
export function slotKey(now: Date): string {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const h = kst.getUTCHours();
  return `${kst.toISOString().slice(0, 10).replace(/-/g, '')}-${h < 11 ? 1 : h < 16 ? 2 : 3}`;
}

/**
 * A time in today's evening slot (#988). A long-form teaser is a Short too, so it takes the evening
 * reel's place instead of making a fourth one: since uploads went out one at a time (12/19), the
 * morning after a day with 4+ Shorts got 0–1 views 3 times out of 3, else 1 time out of 8.
 */
export const eveningSlot = (now: Date): Date => new Date(`${kstDay(now.getTime())}T19:00:00+09:00`);

export const SLOT_PREFIX = 'reels-slot/';

/** True when the slot `now` falls in is already claimed, by a reel or a long-form teaser (#1010). */
export const slotTaken = (refs: string[], now: Date): boolean =>
  refs.includes(`refs/tags/${SLOT_PREFIX}${slotKey(now)}`);

/** A run claims its slot before rendering; publishing can land this much later (#700). */
const CLAIM_LEAD_MS = 20 * 60_000;

/** The KST time in a `reels/20261221-1910-card` tag, or null for other tags. */
function reelTime(tag: string): Date | null {
  const m = tag.match(/^reels\/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})-/);
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+09:00`) : null;
}

/**
 * Slots to give back when the reel `tag` is deleted to be remade (#700): the slot it was published
 * in (and the one before, when the claim was made just before a boundary), but never a slot that
 * another remaining reel still fills — so deleting a reel can't open the door to a second post.
 */
export function slotsToFree(tag: string, remaining: string[]): string[] {
  const at = reelTime(tag);
  if (!at) return [];
  const filled = new Set(remaining.map(reelTime).flatMap((t) => (t ? [slotKey(t)] : [])));
  const keys = [slotKey(at), slotKey(new Date(at.getTime() - CLAIM_LEAD_MS))];
  return [...new Set(keys)].filter((k) => !filled.has(k));
}

/**
 * Toon panels come from the free Workers AI quota (10,000 neurons). Measured 2026-12-16~17 (#617):
 * a 768px panel with references costs ~1,200~1,400 neurons, so one toon (4~5 panels) takes about
 * half, and used neurons come back about 24 hours later, not at 09:00 KST. One toon per 24 hours.
 */
const TOON_GAP_MS = 24 * 60 * 60_000;

/**
 * Only the Reels workflow tags `reels-spent/toon-<UTC minute>`, after a run that drew at least one
 * panel (#627, #631) or got the quota error (#669: the quota was already empty). Tags made before drawing (old `reels-try/…`, #621) are ignored: one made
 * right before a run blocked that very run (12/18 19:09), and a draw that failed on its first panel
 * spent nothing.
 */
export const TOON_TRY_PREFIX = 'reels-spent/toon-';

export function toonTryTag(now: Date): string {
  const s = now.toISOString(); // 2026-12-18T03:09:41.000Z
  return `${TOON_TRY_PREFIX}${s.slice(0, 10).replace(/-/g, '')}T${s.slice(11, 16).replace(':', '')}Z`;
}

/** The draw's ISO time from a ref like `refs/tags/reels-spent/toon-20261218T0309Z`, else null. */
export function toonTryTime(ref: string): string | null {
  const m = ref.match(/reels-spent\/toon-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})Z$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z` : null;
}

/** True while a toon was released or tried in the last 24 hours: drawing now would hit the quota. */
export function toonBlocked(list: RecentReel[], tries: string[], now: Date): boolean {
  const recent = (at: string) => {
    const age = now.getTime() - Date.parse(at);
    return age >= 0 && age < TOON_GAP_MS;
  };
  return list.some((r) => r.format === 'toon' && recent(r.at)) || tries.some(recent);
}

/**
 * Night grow (#663) spends the same rolling 24h quota as the next toon, so it only runs once a toon
 * already drew in that window; otherwise it would leave the coming toon with nothing.
 */
export function growReady(list: RecentReel[], tries: string[], now: Date): boolean {
  return toonBlocked(list, tries, now);
}

/**
 * Runs `work` holding the slot (#638), and gives the slot back if it throws (#663) so a fallback
 * run in the same slot can still post. Null when another run already holds it.
 */
export async function withSlot<T>(
  claim: () => Promise<boolean>,
  release: () => Promise<void>,
  work: () => Promise<T>,
): Promise<T | null> {
  if (!(await claim())) return null;
  try {
    return await work();
  } catch (e) {
    await release().catch(() => {});
    throw e;
  }
}

/**
 * Which format the next automatic reel should be (#603): the one furthest below its strategy share
 * over the last 7 days, so a new format like toon actually gets made. Zero-share formats are never
 * picked; ties go to the bigger share. Toon waits 24 hours after a release or a try (#617, #621).
 * Sims (#1023) are on trial at one a Korean day, never in the morning slot (#1114): reels made
 * there often get stuck near 0 views, which would hide how the format itself does. PC and cloud
 * runs both use this.
 */
export function nextFormat(
  formats: Record<string, number>,
  list: RecentReel[],
  now: Date,
  toonTries: string[] = [],
): string {
  const count = (f: string) => list.filter((r) => r.format === f).length;
  const toonRecently = toonBlocked(list, toonTries, now);
  const simToday = list.some(
    (r) => r.format === 'sim' && kstDay(Date.parse(r.at)) === kstDay(now.getTime()),
  );
  const onlySim = !Object.entries(formats).some(([f, w]) => w > 0 && f !== 'sim');
  const simWaits = simToday || (slotKey(now).endsWith('-1') && !onlySim);
  const n = list.length + 1;
  const candidates = Object.entries(formats).filter(
    ([f, w]) => w > 0 && !(f === 'toon' && toonRecently) && !(f === 'sim' && simWaits),
  );
  if (candidates.length === 0) return 'story';
  candidates.sort(([a, wa], [b, wb]) => wb * n - count(b) - (wa * n - count(a)) || wb - wa);
  return candidates[0]![0];
}
