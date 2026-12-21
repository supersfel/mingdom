/**
 * Reactions drawn like a captured comment thread (#295, 사용자 2026-12-07 "댓글도 캡처 같은 거").
 * The look is a capture; the content is not: the text is our own summary of what people said,
 * nicknames are generic, and there are no like counts (they would be made up).
 */

export interface ThreadComment {
  nick: string;
  ago: string;
  /** Avatar circle color (white initial on it). */
  avatar: string;
  text: string;
}

const NICKS = ['ㅇㅇ', '익명1', '익명2', '익명3', '지나가던 사람', '댓글러'];
/** Dark enough for a white letter (≥ 4.5:1). */
const AVATARS = ['#3b5bdb', '#c2255c', '#2b8a3e', '#5f3dc4', '#d9480f', '#0b7285'];

function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function commentThread(reactions: { text: string }[], seed: string): ThreadComment[] {
  const h = hash(seed);
  const n = reactions.length;
  return reactions.map((r, i) => {
    // Older first, like a thread read top to bottom: the last one is "방금".
    const minutes = (n - 1 - i) * (2 + (h % 3));
    return {
      nick: NICKS[(h + i * 5) % NICKS.length]!,
      ago: minutes === 0 ? '방금' : `${minutes}분 전`,
      avatar: AVATARS[(h + i) % AVATARS.length]!,
      text: r.text,
    };
  });
}

/**
 * The "댓글 N" header (#694): the source post's count, but never fewer than the comments we
 * draw under it — "댓글 2" over four comments reads as a fake capture. No number is made up:
 * it is either the post's own count or what is on screen.
 */
export function threadCount(postComments: number | undefined, shown: number): number {
  return Math.max(postComments ?? 0, shown);
}
