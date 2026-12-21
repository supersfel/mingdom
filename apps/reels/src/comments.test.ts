import { describe, expect, it } from 'vitest';
import { commentThread, threadCount } from './comments.ts';

describe('commentThread (#295: comments that look like a captured thread)', () => {
  it('gives each reaction an anonymous nickname, a time and its own avatar color', () => {
    const got = commentThread([{ text: '이건 좀 선 넘었지' }, { text: '난 이해함' }], '제목');
    expect(got).toHaveLength(2);
    for (const c of got) {
      expect(c.nick).toMatch(/^(ㅇㅇ|익명\d+|지나가던 사람|댓글러)$/);
      expect(c.ago).toMatch(/^(방금|\d+분 전)$/);
      expect(c.avatar).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(got[0]!.text).toBe('이건 좀 선 넘었지');
    expect(got[0]!.nick).not.toBe(got[1]!.nick);
  });

  it('never shows made-up like counts, and stays the same for the same reel', () => {
    const a = commentThread([{ text: 'x' }], '같은 제목');
    expect(a).toEqual(commentThread([{ text: 'x' }], '같은 제목'));
    expect(Object.keys(a[0]!)).not.toContain('likes');
  });

  it('shows newer comments as more recent', () => {
    const got = commentThread([{ text: 'a' }, { text: 'b' }, { text: 'c' }], 't');
    const minutes = got.map((c) => (c.ago === '방금' ? 0 : parseInt(c.ago, 10)));
    expect(minutes).toEqual([...minutes].sort((x, y) => y - x));
  });
});

describe('threadCount (#694: the header never counts fewer comments than it shows)', () => {
  it('uses the post count when it is at least the comments on screen', () => {
    expect(threadCount(187, 4)).toBe(187);
  });

  it('never says fewer than the comments on screen', () => {
    expect(threadCount(2, 4)).toBe(4);
  });

  it('falls back to the comments on screen when the post has no count', () => {
    expect(threadCount(undefined, 3)).toBe(3);
  });
});
