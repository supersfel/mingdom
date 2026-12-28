import { describe, expect, it } from 'vitest';
import { caption, releaseBody, releaseTag, readMeta } from './release.ts';
import { SAMPLES } from './script.ts';

describe('releaseTag', () => {
  it('is reels/ + Korean date and time + format, safe for a git tag', () => {
    expect(releaseTag(new Date('2026-12-07T00:30:00Z'), 'card')).toBe('reels/20261207-0930-card');
  });
});

describe('caption', () => {
  it('ends with the vote and hashtags, ready to paste into Instagram', () => {
    const c = caption(SAMPLES.card);
    expect(c.startsWith(SAMPLES.card.title)).toBe(true);
    expect(c).toContain('1) 앞으로 메기');
    expect(c).toContain('2) 손에 들기');
    expect(c).toMatch(/#논쟁/);
  });
  it('uses the outro question when there is no vote', () => {
    const { vote: _v, ...noVote } = SAMPLES.top3;
    expect(caption(noVote)).toContain(SAMPLES.top3.outro.show);
  });
});

describe('releaseBody / readMeta', () => {
  it('keeps machine-readable details in a hidden comment that reads back', () => {
    const body = releaseBody(SAMPLES.card, 27.46, ['사진: Kim · CC BY']);
    expect(body).toContain(caption(SAMPLES.card));
    expect(body).toContain('사진: Kim · CC BY');
    expect(readMeta(body)).toEqual({ format: 'card', seconds: 27.5 });
  });
  it('reads nothing from a body without the comment', () => {
    expect(readMeta('그냥 글')).toBeNull();
  });
  it('remembers the drama a life reel answers, and says so in the caption (#971)', () => {
    const body = releaseBody({ ...SAMPLES.life, drama: '문무' }, 50, []);
    expect(readMeta(body)).toEqual({ format: 'life', seconds: 50, drama: '문무' });
    expect(body).toContain('드라마 「문무」의 시대를 실제 기록으로 찾아봤어요.');
    expect(body).toMatch(/#문무/);
    expect(releaseBody(SAMPLES.life, 50, [])).not.toContain('드라마');
  });
});
