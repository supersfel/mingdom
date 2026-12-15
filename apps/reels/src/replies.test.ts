import { describe, expect, it } from 'vitest';
import { checkReply, pendingComments, replyBody, skipReason, viewerComments } from './replies.ts';

const ME = 'UCme';

const thread = (
  id: string,
  author: string,
  text: string,
  replies: { author: string; text: string }[] = [],
  total = replies.length,
) => ({
  id,
  snippet: {
    videoId: `v-${id}`,
    totalReplyCount: total,
    topLevelComment: {
      id,
      snippet: {
        authorChannelId: { value: author },
        authorDisplayName: `@${author}`,
        textOriginal: text,
        publishedAt: '2026-12-14T00:00:00Z',
      },
    },
  },
  replies: {
    comments: replies.map((r, i) => ({
      id: `${id}.${i}`,
      snippet: { authorChannelId: { value: r.author }, textOriginal: r.text },
    })),
  },
});

describe('skipReason (#447: never answer spam or abuse)', () => {
  it('lets a normal viewer comment through', () => {
    expect(skipReason('저는 1번이요 ㅋㅋ 상추 꼬다리 왜 버려요')).toBeNull();
    expect(skipReason('텔레비전에서도 이 얘기 나오던데')).toBeNull();
    expect(skipReason('카톡으로 헤어지자는 건 좀 아니죠')).toBeNull();
  });

  it('skips links, ads and abuse', () => {
    expect(skipReason('여기 보세요 https://spam.example')).toBe('link');
    expect(skipReason('www.spam.example 가면 돈 줌')).toBe('link');
    expect(skipReason('부업으로 하루 30만원')).toBe('ad');
    expect(skipReason('카톡 문의 주세요')).toBe('ad');
    expect(skipReason('텔레그램 문의')).toBe('ad');
    expect(skipReason('씨발 이게 영상이냐')).toBe('abuse');
    expect(skipReason('   ')).toBe('empty');
  });
});

describe('pendingComments (#447)', () => {
  it('lists viewer comments the channel has not answered yet', () => {
    const json = {
      items: [
        thread('a', 'viewer1', '2번이 맞죠'),
        thread('b', 'viewer2', '공감해요', [{ author: ME, text: '감사해요!' }]),
        thread('c', ME, '여러분은 1번? 2번?'),
        thread('d', 'viewer3', '광고 https://x.example'),
      ],
    };
    const out = pendingComments(json, ME);
    expect(out.map((c) => c.id)).toEqual(['a']);
    expect(out[0]).toMatchObject({ videoId: 'v-a', author: '@viewer1', text: '2번이 맞죠' });
  });

  it('treats a thread with more replies than shown as possibly answered (no double replies)', () => {
    const json = { items: [thread('e', 'viewer4', '저는 반대', [], 7)] };
    expect(pendingComments(json, ME)).toEqual([]);
  });

  it('keeps at most 20 a run, and tolerates junk input', () => {
    const items = Array.from({ length: 30 }, (_, i) => thread(`t${i}`, `v${i}`, `댓글 ${i}`));
    expect(pendingComments({ items }, ME)).toHaveLength(20);
    expect(pendingComments(null, ME)).toEqual([]);
    expect(pendingComments({ items: [{}] }, ME)).toEqual([]);
  });
});

describe('reply text (#447)', () => {
  it('accepts a short, friendly reply', () => {
    expect(checkReply('1번 고르셨군요! 저도 같은 생각이에요 😄')).toEqual([]);
  });

  it('rejects empty, long, or linked replies', () => {
    expect(checkReply(' ')).toContain('빈 답글');
    expect(checkReply('가'.repeat(201))).toContain('200자 넘음');
    expect(checkReply('여기 보세요 https://x.example')).toContain('링크 금지');
  });

  it('builds the comments.insert body under the viewer comment', () => {
    expect(replyBody('a', '고마워요')).toEqual({
      snippet: { parentId: 'a', textOriginal: '고마워요' },
    });
  });
});

describe('viewerComments (#534: our own first comment is not engagement)', () => {
  it('counts only comments and replies written by viewers, per video', () => {
    const json = {
      items: [
        thread('a', ME, '여러분은 1번? 2번?'),
        thread('b', 'viewer1', '2번이죠', [
          { author: ME, text: '저도요!' },
          { author: 'viewer2', text: '전 1번' },
        ]),
        thread('c', ME, '구독 부탁해요', [{ author: 'viewer3', text: '했어요' }]),
      ],
    };
    // thread() puts every thread on its own video (v-<id>).
    expect(viewerComments(json, ME)).toEqual({ 'v-a': 0, 'v-b': 2, 'v-c': 1 });
  });

  it('counts replies the list did not show as viewers, and tolerates junk', () => {
    const json = { items: [thread('d', 'viewer4', '저는 반대', [{ author: ME, text: '오' }], 5)] };
    // 1 top-level + 4 hidden replies (the shown one is ours).
    expect(viewerComments(json, ME)).toEqual({ 'v-d': 5 });
    expect(viewerComments(null, ME)).toEqual({});
    expect(viewerComments({ items: [{}] }, ME)).toEqual({});
  });
});
