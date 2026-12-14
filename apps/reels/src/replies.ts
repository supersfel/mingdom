/**
 * Answering viewers (#447): a channel that replies gets more comments, and comments lift Shorts.
 * Pure helpers here; the network side is cli/youtube-replies.ts. Replies are written one by one by
 * the autopilot (no canned text), so this only finds what is waiting and checks what goes out.
 */

/** At most this many a run: each reply costs 50 quota units and should be read and written. */
export const MAX_PER_RUN = 20;
const MAX_REPLY = 200;

const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|kr|io|me|ly|gg)\b/i;
const AD =
  /부업|수익\s*인증|(카톡|카카오톡)\s*(아이디|id|문의|주세요)|텔레그램|텔레\s*(문의|아이디|id)|오픈\s*채팅|문의\s*주세요|구독\s*(해\s*주시면|맞구독)|맞구독|홍보/;
const ABUSE = /씨발|시발|ㅅㅂ|병신|ㅂㅅ|개새|좆|존나|미친\s*놈|꺼져/;

/** Why a viewer comment gets no reply, or null when it should get one. */
export function skipReason(text: string): 'empty' | 'link' | 'ad' | 'abuse' | null {
  const t = text.trim();
  if (!t) return 'empty';
  if (LINK.test(t)) return 'link';
  if (AD.test(t)) return 'ad';
  if (ABUSE.test(t)) return 'abuse';
  return null;
}

export interface PendingComment {
  /** Top-level comment id = the parentId of our reply. */
  id: string;
  videoId: string;
  author: string;
  text: string;
  at: string;
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === 'object' ? (x as Obj) : {});
const str = (x: unknown) => (typeof x === 'string' ? x : '');
const authorOf = (snippet: Obj) => str(obj(snippet.authorChannelId).value);

/**
 * Viewer comments the channel has not answered, from a commentThreads.list response
 * (part=snippet,replies). Answered = one of the shown replies is ours. The list shows only a few
 * replies, so a thread with more replies than shown counts as answered: better to miss one than
 * to reply twice.
 */
export function pendingComments(json: unknown, channelId: string): PendingComment[] {
  const items = obj(json).items;
  if (!Array.isArray(items)) return [];
  const out: PendingComment[] = [];
  for (const item of items) {
    const snippet = obj(obj(item).snippet);
    const top = obj(snippet.topLevelComment);
    const topSnippet = obj(top.snippet);
    const id = str(top.id);
    const text = str(topSnippet.textOriginal);
    if (!id || !text || authorOf(topSnippet) === channelId) continue;
    const shown = obj(obj(item).replies).comments;
    const replies = Array.isArray(shown) ? shown : [];
    if (replies.some((r) => authorOf(obj(obj(r).snippet)) === channelId)) continue;
    const total = typeof snippet.totalReplyCount === 'number' ? snippet.totalReplyCount : 0;
    if (total > replies.length) continue;
    if (skipReason(text)) continue;
    out.push({
      id,
      videoId: str(snippet.videoId),
      author: str(topSnippet.authorDisplayName),
      text: text.slice(0, 500),
      at: str(topSnippet.publishedAt),
    });
    if (out.length >= MAX_PER_RUN) break;
  }
  return out;
}

/** Problems with a reply before it goes out under the channel's name (empty = fine). */
export function checkReply(text: string): string[] {
  const t = text.trim();
  const problems: string[] = [];
  if (!t) problems.push('빈 답글');
  if (t.length > MAX_REPLY) problems.push(`${MAX_REPLY}자 넘음`);
  if (LINK.test(t)) problems.push('링크 금지');
  return problems;
}

/** comments.insert body: a reply under the viewer's comment. */
export const replyBody = (parentId: string, text: string) => ({
  snippet: { parentId, textOriginal: text.trim() },
});
