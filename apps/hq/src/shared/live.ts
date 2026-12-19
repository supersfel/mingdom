import { isToday, type Reel, type ReelRequest } from './reels.ts';

/** The "what's happening now" lines on the projects tab's live cards (#280). */

export interface ReelsLive {
  today: number;
  /** The channel's daily plan from strategy.json (#646); null when it is unknown. */
  perDay: number | null;
  line: string;
  thumbs: string[];
}

export function reelsLive(
  {
    reels,
    requests,
    perDay: plan,
  }: { reels: Reel[]; requests: ReelRequest[]; perDay?: number | null },
  now: Date,
): ReelsLive {
  const today = reels.filter((r) => isToday(r.createdAt, now));
  const perDay =
    typeof plan === 'number' && Number.isFinite(plan) && plan >= 1 ? Math.round(plan) : null;
  const idle =
    perDay === null
      ? '매일 자동으로 새로 만들어요'
      : today.length >= perDay
        ? '오늘 몫은 다 올렸어요'
        : `${perDay - today.length}개 더 올라갈 예정이에요`;
  const making = requests.filter((r) => r.making).length;
  const waiting = requests.length - making;
  const parts = [
    ...(making ? [`요청 ${making}개 만드는 중`] : []),
    ...(waiting ? [`${making ? '' : '요청 '}${waiting}개 대기`] : []),
  ];
  return {
    today: today.length,
    perDay,
    line: parts.length ? parts.join(' · ') : idle,
    thumbs: today.flatMap((r) => (r.thumb ? [r.thumb] : [])).slice(0, 3),
  };
}

export interface TripLive {
  title: string;
  line: string;
  big: string;
  small: string;
}

const DAY_MS = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

/** D-day before the trip, "N일째" during it, nothing once it is over. `today` is YYYY-MM-DD. */
export function tripLive(
  trip: { title: string; subtitle: string; days: { date: string }[] },
  today: string,
  /** Packing ticks (#349), shown only before leaving. */
  packed?: { done: number; total: number },
  /** While travelling (#379): what is on now or next today; null = the day is done. */
  next?: { label: string; time: string; title: string } | null,
): TripLive | null {
  const first = trip.days[0]?.date;
  const last = trip.days.at(-1)?.date;
  if (!first || !last || today > last) return null;
  const base = { title: trip.title, line: trip.subtitle };
  if (today < first)
    return {
      ...base,
      ...(packed && packed.total > 0
        ? {
            line: `${trip.subtitle} · 준비물 ${packed.done >= packed.total ? '다 챙겼어요' : `${packed.done}/${packed.total}`}`,
          }
        : {}),
      big: `D-${Math.round((utc(first) - utc(today)) / DAY_MS)}`,
      small: '출발까지',
    };
  return {
    ...base,
    ...(next ? { line: `${next.label} · ${next.time} ${next.title}` } : {}),
    ...(next === null ? { line: '오늘 일정 끝, 푹 쉬어요' } : {}),
    big: `${Math.round((utc(today) - utc(first)) / DAY_MS) + 1}일째`,
    small: '여행 중',
  };
}
