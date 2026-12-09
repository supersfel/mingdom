import { describe, expect, it } from 'vitest';
import { PHRASES } from './phrases.ts';

describe('phrases to show (#358)', () => {
  it('has the everyday ones, each with Japanese and its Korean meaning', () => {
    expect(PHRASES.length).toBeGreaterThanOrEqual(10);
    for (const p of PHRASES) {
      expect(p.ko.length).toBeGreaterThan(0);
      // Japanese text: kana or kanji, nothing in Hangul.
      expect(p.ja).toMatch(/[぀-ヿ一-龯]/);
      expect(p.ja).not.toMatch(/[가-힣]/);
    }
    expect(new Set(PHRASES.map((p) => p.id)).size).toBe(PHRASES.length);
    expect(PHRASES.map((p) => p.id)).toEqual(expect.arrayContaining(['toilet', 'check', 'card']));
  });
});
