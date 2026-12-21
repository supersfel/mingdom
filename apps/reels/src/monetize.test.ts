import { describe, expect, it } from 'vitest';
import { feedItems } from './feed.ts';
import { caption, RECONSTRUCTED } from './release.ts';
import { checkScript, SAMPLES, type Script } from './script.ts';
import { segmentsOf } from './voice.ts';

// #395: YouTube does not pay for "templated storylines … without the creator's original insights"
// or "deceptive or misleading narratives" (support.google.com/youtube/answer/1311392, 2026-12-10).
const take = {
  say: '저라면 열쇠는 받되 일요일은 격주로 하자고 할 것 같아요.',
  show: '열쇠는 받고, 일요일은 격주로',
};
const card: Script = { ...SAMPLES.card, take };

describe('my take: one line of our own view in every card/story reel (#395)', () => {
  it('is read after the comments, right before the outro (the vote moved up front, #702)', () => {
    const keys = segmentsOf(card).map((s) => s.key);
    expect(keys.indexOf('take')).toBe(keys.indexOf('outro') - 1);
    expect(keys.indexOf('take')).toBeGreaterThan(keys.lastIndexOf('reaction0'));
    expect(segmentsOf(card).find((s) => s.key === 'take')?.text).toBe(take.say);
  });
  it('shows as its own item in the thread, on the take beat', () => {
    const it = feedItems(card).find((i) => i.kind === 'take');
    expect(it).toEqual({ kind: 'take', beat: 'take', text: take.show });
  });
  it('is required for card and story, optional for top3, and short on screen', () => {
    const { take: _, ...noTake } = SAMPLES.story;
    expect(checkScript(noTake).join()).toContain('내 생각');
    expect(
      checkScript({ ...card, take: { say: take.say, show: '가'.repeat(30) } }).join(),
    ).toContain('내 생각');
    expect(checkScript(card)).toEqual([]);
    expect(checkScript(SAMPLES.top3)).toEqual([]);
  });
});

describe('honest framing (#395)', () => {
  it('says in the caption that the story and comments are reconstructed', () => {
    expect(caption(card)).toContain(RECONSTRUCTED);
    expect(RECONSTRUCTED).toMatch(/재구성/);
  });
});
