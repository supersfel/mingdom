/** One stop on a day's main plan. `time` is local Japan time ("HH:MM"), empty when flexible. */
export interface PlanItem {
  time: string;
  title: string;
  note?: string;
  kind?: 'flight' | 'train' | 'bus' | 'stay' | 'food' | 'sight';
  /** A guess Claude filled in; the user should confirm it. */
  draft?: boolean;
}

/** Situations to filter swap options by. */
export type Tag = 'indoor' | 'walk' | 'view' | 'food' | 'shop';

export interface SwapOption {
  id: string;
  label: string; // "A", "B", "C"
  title: string;
  /** Short reason to pick it, shown big on the card. */
  pick: string;
  detail: string;
  access?: string;
  tags: Tag[];
}

export interface Day {
  date: string; // YYYY-MM-DD
  title: string;
  plan: PlanItem[];
  /** When to reach for the options, e.g. "나고야성이 일찍 끝나면". */
  optionsWhen?: string;
  options: SwapOption[];
}

export type Status =
  { kind: 'before'; daysLeft: number } | { kind: 'during'; dayIndex: number } | { kind: 'after' };

const DAY_MS = 86_400_000;
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The phone's calendar day as YYYY-MM-DD. */
export function toLocalDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function tripStatus(today: string, days: readonly Pick<Day, 'date'>[]): Status {
  const first = days[0]?.date ?? today;
  const last = days.at(-1)?.date ?? first;
  if (today < first)
    return { kind: 'before', daysLeft: Math.round((toUtc(first) - toUtc(today)) / DAY_MS) };
  if (today > last) return { kind: 'after' };
  const dayIndex = days.findIndex((d) => d.date === today);
  return { kind: 'during', dayIndex: Math.max(0, dayIndex) };
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function formatDay(date: string): string {
  const d = new Date(toUtc(date));
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEKDAYS[d.getUTCDay()]})`;
}

export function optionsFor(day: Day, tag: Tag | null): SwapOption[] {
  return tag ? day.options.filter((o) => o.tags.includes(tag)) : day.options;
}
