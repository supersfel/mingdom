import type { Place } from './places.ts';
import { formatDay, type Day } from './plan.ts';
import { ANCHOR_MINUTES, type TimelineEntry } from './schedule.ts';
import { timeText } from './timeline.ts';

const stayText = (minutes: number) =>
  minutes >= 60
    ? `약 ${Math.round(minutes / 30) / 2}시간`.replace('.5시간', '시간 반')
    : `약 ${minutes}분`;

/**
 * One day as plain text to send in a chat (#368): the day, then each fixed thing and picked
 * place in time order. Places I deleted (unknown ids) are left out.
 */
export function dayShareText(
  tripTitle: string,
  day: Day,
  index: number,
  timeline: readonly TimelineEntry[],
  places: readonly Place[],
): string {
  const byId = new Map(places.map((p) => [p.id, p]));
  const lines = timeline.flatMap((e) => {
    if (e.kind === 'anchor') return [`${e.item.time} ${e.item.title}`];
    const place = byId.get(e.row.id);
    if (!place) return [];
    return [`${timeText(e.row.start)} ${place.name} (${stayText(e.row.end - e.row.start)})`];
  });
  return [
    `[${tripTitle}] ${index + 1}일 차 · ${formatDay(day.date)}`,
    day.title,
    '',
    ...(lines.length ? lines : ['아직 일정이 없어요.']),
  ].join('\n');
}

/**
 * What is on right now, or else the next thing today (#379), for the "지금" card during the
 * trip. `now` is minutes since midnight; null once the day's last thing has ended.
 */
export function nextUp(
  timeline: readonly TimelineEntry[],
  places: readonly Place[],
  now: number,
): { label: '지금' | '다음'; time: string; title: string } | null {
  const at = nowIndex(timeline, places, now);
  const e = at && timeline[at.index];
  if (!at || !e) return null;
  const title = e.kind === 'anchor' ? e.item.title : places.find((p) => p.id === e.row.id)!.name;
  return { label: at.label, time: timeText(e.kind === 'anchor' ? e.time : e.row.start), title };
}

/** Which row of the day is on now, or comes next (#390); null once the day is over. */
export function nowIndex(
  timeline: readonly TimelineEntry[],
  places: readonly Place[],
  now: number,
): { index: number; label: '지금' | '다음' } | null {
  const known = new Set(places.map((p) => p.id));
  for (const [index, e] of timeline.entries()) {
    const start = e.kind === 'anchor' ? e.time : e.row.start;
    const end = e.kind === 'anchor' ? e.time + ANCHOR_MINUTES : e.row.end;
    if ((e.kind === 'place' && !known.has(e.row.id)) || end <= now) continue;
    return { index, label: start <= now ? '지금' : '다음' };
  }
  return null;
}
