import type { Place } from './places.ts';
import { formatDay, type Day } from './plan.ts';
import type { TimelineEntry } from './schedule.ts';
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
