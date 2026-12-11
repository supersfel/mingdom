/**
 * The reels project's report (#321): today's runs and the next video, engagement, and what is
 * blocked. Pure functions over data hq already loads.
 */
import { userAsks } from './work.ts';

/** When the automatic run (`reels-auto` scheduled task) starts each day, in KST. */
export const RUN_HOURS = [8, 12, 19] as const;
/** A run starts up to ~15 min late and takes a while; within this many hours it is "making". */
const RUN_WINDOW_H = 1;

export type SlotState = 'done' | 'making' | 'missed' | 'next' | 'later' | 'rest';
export interface PlanSlot {
  hour: number;
  state: SlotState;
  title?: string;
  tag?: string;
}
export interface TodayPlan {
  made: number;
  target: number;
  slots: PlanSlot[];
  next: { day: 'today' | 'tomorrow'; hour: number; label: string };
}

const KST = 9 * 3_600_000;
const kstDay = (t: number) => new Date(t + KST).toISOString().slice(0, 10);
const kstHour = (t: number) => {
  const d = new Date(t + KST);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
};

export function hourLabel(h: number): string {
  if (h === 12) return '낮 12시';
  return h < 12 ? `오전 ${h}시` : `오후 ${h - 12}시`;
}

export function todayPlan(
  reels: { tag: string; title: string; createdAt: string }[],
  perDay: number,
  now: Date,
): TodayPlan {
  const t = now.getTime();
  const today = kstDay(t);
  const mine = reels
    .filter((r) => kstDay(Date.parse(r.createdAt)) === today)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const slots: PlanSlot[] = RUN_HOURS.map((hour) => ({ hour, state: 'later' }));
  for (const r of mine) {
    const h = kstHour(Date.parse(r.createdAt));
    let i = RUN_HOURS.findLastIndex((s) => s <= h);
    if (i < 0) i = 0;
    const slot = slots[i]!;
    if (slot.state !== 'done') Object.assign(slot, { state: 'done', title: r.title, tag: r.tag });
  }
  const made = mine.length;
  const target = Math.max(1, perDay);
  const nowH = kstHour(t);
  let next: TodayPlan['next'] | null = null;
  for (const s of slots) {
    if (s.state === 'done') continue;
    if (made >= target) s.state = 'rest';
    else if (nowH >= s.hour + RUN_WINDOW_H) s.state = 'missed';
    else if (nowH >= s.hour) {
      s.state = 'making';
      next ??= { day: 'today', hour: s.hour, label: '지금 만드는 중이에요' };
    } else if (!next) {
      s.state = 'next';
      next = { day: 'today', hour: s.hour, label: `오늘 ${hourLabel(s.hour)}쯤` };
    }
  }
  const first = RUN_HOURS[0];
  return {
    made,
    target,
    slots,
    next: next ?? { day: 'tomorrow', hour: first, label: `내일 ${hourLabel(first)}쯤` },
  };
}

export function engagement(videos: { views: number; likes: number; comments: number }[]) {
  const sum = (k: 'views' | 'likes' | 'comments') => videos.reduce((s, v) => s + v[k], 0);
  const views = sum('views');
  const comments = sum('comments');
  return {
    views,
    likes: sum('likes'),
    comments,
    commentsPer1k: views > 0 ? Math.round((comments / views) * 10_000) / 10 : null,
  };
}

export interface AlertIssue {
  number: number;
  title: string;
  html_url: string;
  body?: string | null;
  labels: { name: string }[];
  pull_request?: unknown;
}
export interface ReelAlert {
  kind: 'blocked' | 'ask';
  text: string;
  url: string;
}

const REELS_WORDS = /릴스|쇼츠|유튜브|인스타|틱톡/;

/** What is stuck for the reels project: blocked app:reels issues, then reels asks (#325). */
export function reelAlerts(issues: AlertIssue[]): ReelAlert[] {
  const blocked: ReelAlert[] = [];
  const asks: ReelAlert[] = [];
  for (const i of issues) {
    if (i.pull_request) continue;
    const names = i.labels.map((l) => l.name);
    if (names.includes('blocked') && names.includes('app:reels'))
      blocked.push({ kind: 'blocked', text: `#${i.number} ${i.title}`, url: i.html_url });
    for (const a of userAsks(i.body ?? undefined, names))
      if (REELS_WORDS.test(a)) asks.push({ kind: 'ask', text: a, url: i.html_url });
  }
  return [...blocked, ...asks].slice(0, 8);
}
