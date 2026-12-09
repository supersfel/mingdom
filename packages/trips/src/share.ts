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
  const byId = new Map(places.map((p) => [p.id, p]));
  for (const e of timeline) {
    const start = e.kind === 'anchor' ? e.time : e.row.start;
    const end = e.kind === 'anchor' ? e.time + ANCHOR_MINUTES : e.row.end;
    const title = e.kind === 'anchor' ? e.item.title : byId.get(e.row.id)?.name;
    if (!title || end <= now) continue;
    return { label: start <= now ? '지금' : '다음', time: timeText(start), title };
  }
  return null;
}
