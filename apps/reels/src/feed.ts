import { voteFirst, type Script } from './script.ts';

/**
 * The reel as a scrolling community thread (#313, 사용자 2026-12-08 "아직도 답답하고, 커뮤 댓글을
 * 보여주는 게 좋잖아"): the post, its body read line by line, then comments piling up one by one.
 * Each item shows up when its voice beat starts; the panel scrolls so the newest one is in view.
 */
export type FeedKind = 'post' | 'line' | 'comment' | 'rank' | 'take' | 'vote' | 'question';

export interface FeedItem {
  kind: FeedKind;
  /** The voice beat that brings this item in (see voice.ts segmentsOf). */
  beat: string;
  text: string;
  reply?: boolean;
  /** TOP3 ranks (#476): the medal number and the short line under the title. */
  rank?: 1 | 2 | 3;
  note?: string;
}

export function feedItems(s: Script): FeedItem[] {
  // The post comes with the hook beat (#558): Feed.tsx brings the thread in as the first body line
  // starts, so the capture and the story show up together right after the hook.
  const items: FeedItem[] = [{ kind: 'post', beat: 'hook', text: s.post?.title ?? s.title }];
  s.lines.forEach((l, i) => items.push({ kind: 'line', beat: `line${i}`, text: l.say }));
  // Same place as the voice asks it (voice.ts segmentsOf, #702).
  const early = voteFirst(s);
  if (early) items.push({ kind: 'vote', beat: 'vote', text: s.vote!.question });
  (s.reactions ?? []).forEach((r, i) =>
    items.push({ kind: 'comment', beat: `reaction${i}`, text: r.text, reply: r.reply === true }),
  );
  // Same order as the voice (voice.ts segmentsOf): rank 1 first.
  [...(s.items ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .forEach((it) =>
      items.push({
        kind: 'rank',
        beat: `item${it.rank}`,
        text: it.title,
        rank: it.rank,
        note: it.note,
      }),
    );
  if (s.take) items.push({ kind: 'take', beat: 'take', text: s.take.show });
  if (s.vote && !early) items.push({ kind: 'vote', beat: 'vote', text: s.vote.question });
  items.push({ kind: 'question', beat: 'outro', text: s.outro.show });
  return items;
}

/** How many items are on screen when beat `current` is being spoken. */
export function shownUpTo(items: FeedItem[], order: string[], current: string): number {
  const now = order.indexOf(current);
  return items.filter((it) => {
    const at = order.indexOf(it.beat);
    return at >= 0 && at <= now;
  }).length;
}

/** Font size (px) and the fixed parts (padding, header rows) of each item, as Feed.tsx draws them. */
export const ITEM_STYLE: Record<FeedKind, { font: number; fixed: number; indent: number }> = {
  post: { font: 58, fixed: 150, indent: 0 },
  line: { font: 44, fixed: 26, indent: 0 },
  comment: { font: 46, fixed: 110, indent: 92 },
  rank: { font: 52, fixed: 120, indent: 110 },
  take: { font: 50, fixed: 120, indent: 0 },
  vote: { font: 50, fixed: 330, indent: 0 },
  question: { font: 64, fixed: 80, indent: 0 },
};
const LINE_HEIGHT = 1.38;
/** Hangul in Pretendard is about one em wide; a little slack for word breaks (keep-all). */
const CHAR_EM = 0.98;

/** Estimated height in px of an item drawn `width` px wide (good enough to scroll by). */
export function itemHeight(item: FeedItem, width: number): number {
  const st = ITEM_STYLE[item.kind];
  const inner = width - st.indent - (item.reply ? 70 : 0);
  const perLine = Math.max(4, Math.floor(inner / (st.font * CHAR_EM)));
  const lines = Math.max(1, Math.ceil([...item.text].length / perLine));
  return Math.round(st.fixed + lines * st.font * LINE_HEIGHT);
}

/**
 * Scroll offset that keeps the last of the first `shown` items inside a `viewport` px window.
 * `peek` px above the window still show (the panel's top padding, #706); if that leaves less than
 * `minPart` px of a scrolled-away item there, it reads as a stray strip, so scroll it fully away.
 */
export function scrollTo(
  heights: number[],
  shown: number,
  viewport: number,
  peek = 0,
  minPart = 0,
): number {
  const total = heights.slice(0, shown).reduce((a, b) => a + b, 0);
  const scroll = Math.max(0, total - viewport);
  const edge = scroll - peek;
  if (edge <= 0) return scroll;
  let end = 0;
  for (const h of heights.slice(0, shown)) {
    end += h;
    if (edge < end) return end - edge < minPart ? end + peek : scroll;
  }
  return scroll;
}

/**
 * Height of the capture panel (#536): only as tall as the first `shown` items plus `room`
 * (padding), up to `max`; past that the list scrolls inside it. A full-height panel with one
 * title on it left half the screen empty for the first seconds of every reel.
 */
export function panelHeight(heights: number[], shown: number, max: number, room: number): number {
  const total = heights.slice(0, shown).reduce((a, b) => a + b, 0);
  return Math.min(max, total + room);
}

/** The two capture looks: a light app and a dark app. Text ≥ 7:1, sub text ≥ 4.5:1 (feed.test.ts). */
export const PANELS = {
  light: { bg: '#ffffff', text: '#15151a', sub: '#5f5f6b', line: '#ececf0', chip: '#ececf1' },
  dark: { bg: '#1c1d22', text: '#f4f4f6', sub: '#a6a7b0', line: '#2e2f36', chip: '#2e2f36' },
} as const;
export type PanelTone = keyof typeof PANELS;
