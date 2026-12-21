import { describe, expect, it } from 'vitest';
import { SAMPLES } from './script.ts';
import { captions, parseBoundaries, segmentsOf, timeline, type Word } from './voice.ts';

const meta = {
  Metadata: [
    {
      Type: 'WordBoundary',
      Data: { Offset: 1_000_000, Duration: 2_625_000, text: { Text: '하루' } },
    },
    { Type: 'SentenceBoundary', Data: { Offset: 0, Duration: 1, text: { Text: 'x' } } },
    {
      Type: 'WordBoundary',
      Data: { Offset: 3_750_000, Duration: 3_500_000, text: { Text: '만에' } },
    },
  ],
};

describe('voice timing', () => {
  it('reads word times in seconds from the voice metadata', () => {
    expect(parseBoundaries(meta)).toEqual([
      { text: '하루', start: 0.1, end: 0.3625 },
      { text: '만에', start: 0.375, end: 0.725 },
    ]);
    expect(parseBoundaries({})).toEqual([]);
  });

  it('groups words into short captions that never run past the next word', () => {
    const w = (text: string, start: number): Word => ({ text, start, end: start + 0.3 });
    const words = [
      w('근데', 0),
      w('진짜', 0.4),
      w('문제는', 0.8),
      w('그', 1.3),
      w('다음이었어요', 1.5),
    ];
    const c = captions(words, 6);
    expect(c.map((x) => x.text)).toEqual(['근데 진짜', '문제는 그', '다음이었어요']);
    for (let i = 1; i < c.length; i++) expect(c[i - 1]!.end).toBeLessThanOrEqual(c[i]!.start);
  });

  it('lays segments one after another with a short breath between', () => {
    const t = timeline([1.2, 2, 0.5], 0.2);
    expect(t).toEqual([
      { start: 0, end: 1.2 },
      { start: 1.4, end: 3.4 },
      { start: 3.6, end: 4.1 },
    ]);
  });
});

describe('what gets read out', () => {
  it('reads a card reel hook, lines, the vote, reactions, then the outro, never the post summary (#558, #702)', () => {
    const s = segmentsOf(SAMPLES.card);
    expect(s[0]).toEqual({ key: 'hook', text: SAMPLES.card.hook.text });
    expect(s.map((x) => x.key)).toEqual([
      'hook',
      'line0',
      'line1',
      'line2',
      'vote',
      'reaction0',
      'reaction1',
      'reaction2',
      'reaction3',
      'take',
      'outro',
    ]);
  });
  it('asks the vote right after the story in card and story reels: most viewers leave at ~65% (#702)', () => {
    for (const s of [SAMPLES.card, SAMPLES.story]) {
      const keys = segmentsOf(s).map((x) => x.key);
      const lastLine = keys.findLastIndex((k) => k.startsWith('line'));
      expect(keys[lastLine + 1]).toBe('vote');
    }
  });
  it('keeps the vote at the end of TOP3 and toon reels: it needs the ranks or the whole story', () => {
    for (const s of [SAMPLES.top3, { ...SAMPLES.story, format: 'toon' as const }]) {
      const keys = segmentsOf(s).map((x) => x.key);
      expect(keys.slice(-2)).toEqual(['vote', 'outro']);
    }
  });
  it('does not say the post summary: the hook and the first line already tell it (#558)', () => {
    const text = segmentsOf(SAMPLES.card)
      .map((x) => x.text)
      .join(' ');
    expect(SAMPLES.card.post).toBeDefined();
    expect(text).not.toContain(SAMPLES.card.post!.summary!);
  });
  it('reads the vote with the two choices as 1 and 2', () => {
    const vote = segmentsOf(SAMPLES.card).find((x) => x.key === 'vote');
    expect(vote?.text).toContain('1');
    expect(vote?.text).toContain(SAMPLES.card.vote!.a);
    expect(vote?.text).toContain('2');
  });
  it('reads TOP3 items from first to third', () => {
    const keys = segmentsOf(SAMPLES.top3).map((x) => x.key);
    expect(keys.slice(-6)).toEqual(['item1', 'item2', 'item3', 'take', 'vote', 'outro']);
    expect(segmentsOf(SAMPLES.top3).find((x) => x.key === 'item1')!.text).toMatch(/^1위/);
  });
});

describe('segmentsOf with a post (#303, #558)', () => {
  it('goes from the hook straight to the first body line, without the summary', async () => {
    const { SAMPLES } = await import('./script.ts');
    const s = { ...SAMPLES.card, post: { site: '인벤', title: 't', summary: '요약이에요' } };
    expect(segmentsOf(s).slice(0, 2)).toEqual([
      { key: 'hook', text: s.hook.text },
      { key: 'line0', text: s.lines[0]!.say },
    ]);
  });
});
