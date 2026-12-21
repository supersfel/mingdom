import { describe, expect, it } from 'vitest';
import { feedItems, itemHeight, PANELS, panelHeight, scrollTo, shownUpTo } from './feed.ts';
import { SAMPLES, type Script } from './script.ts';
import { contrast, pickTheme } from './theme.ts';

const card: Script = {
  ...SAMPLES.card,
  reactions: [{ text: '첫 댓글' }, { text: '반박 답글', reply: true }, { text: '셋째' }],
};

describe('feedItems (#313: the reel reads like a scrolling community thread)', () => {
  it('stacks the post, its body lines, the vote, the comments and the question in spoken order (#702)', () => {
    const items = feedItems(card);
    expect(items.map((i) => i.kind)).toEqual([
      'post',
      'line',
      'line',
      'line',
      'vote',
      'comment',
      'comment',
      'comment',
      'take',
      'question',
    ]);
    // Each item appears when its voice beat starts.
    expect(items.map((i) => i.beat)).toEqual([
      'hook',
      'line0',
      'line1',
      'line2',
      'vote',
      'reaction0',
      'reaction1',
      'reaction2',
      'take',
      'outro',
    ]);
  });
  it('stacks TOP3 ranks in spoken order, then the take, the vote and the question (#476)', () => {
    const items = feedItems(SAMPLES.top3);
    expect(items.map((i) => i.kind)).toEqual([
      'post',
      ...SAMPLES.top3.lines.map(() => 'line'),
      'rank',
      'rank',
      'rank',
      'take',
      'vote',
      'question',
    ]);
    const ranks = items.filter((i) => i.kind === 'rank');
    expect(ranks.map((i) => [i.beat, i.rank])).toEqual([
      ['item1', 1],
      ['item2', 2],
      ['item3', 3],
    ]);
    expect(ranks[0]!.text).toBe('지하철 백팩 논쟁');
    expect(ranks[0]!.note).toBe('앞으로 메기 vs 손에 들기');
  });
  it('keeps replies as replies and reads the full spoken line in the body', () => {
    const items = feedItems(card);
    expect(items.filter((i) => i.kind === 'comment').map((i) => i.reply)).toEqual([
      false,
      true,
      false,
    ]);
    expect(items[1]!.text).toBe(card.lines[0]!.say);
  });
  it('shows the collected post with the hook, without reading it out (#558)', () => {
    // The capture is up the moment the hook ends and the first body line starts.
    expect(feedItems(card)[0]).toMatchObject({
      kind: 'post',
      beat: 'hook',
      text: card.post!.title,
    });
  });
  it('without a collected post, still opens with a post made from the title, shown with the hook', () => {
    const { post: _post, ...noPost } = card;
    const first = feedItems(noPost)[0]!;
    expect(first).toMatchObject({ kind: 'post', beat: 'hook', text: card.title });
  });
});

describe('shownUpTo', () => {
  it('shows every item whose beat has started', () => {
    const items = feedItems(card);
    const order = ['hook', 'line0', 'line1', 'line2', 'reaction0', 'reaction1'];
    expect(shownUpTo(items, order, 'hook')).toBe(1);
    expect(shownUpTo(items, order, 'line1')).toBe(3);
    expect(shownUpTo(items, order, 'reaction1')).toBe(6);
  });
});

describe('itemHeight and scrollTo (#313: the newest item is always on screen)', () => {
  it('grows with longer text and narrower panels', () => {
    const short = { kind: 'comment' as const, beat: 'x', text: '짧음', reply: false };
    const long = {
      ...short,
      text: '이건 훨씬 긴 댓글이라서 두 줄이나 세 줄로 넘어가게 됩니다 진짜로요',
    };
    expect(itemHeight(long, 900)).toBeGreaterThan(itemHeight(short, 900));
    expect(itemHeight(long, 600)).toBeGreaterThan(itemHeight(long, 900));
  });
  it('does not scroll while everything fits, then keeps the last shown item in view', () => {
    expect(scrollTo([200, 200, 200], 2, 1000)).toBe(0);
    expect(scrollTo([400, 400, 400, 400], 4, 1000)).toBe(600);
    // Only the shown items count.
    expect(scrollTo([400, 400, 400, 400], 2, 1000)).toBe(0);
  });
  it('never leaves a thin strip of a scrolled-away item in the top padding (#706)', () => {
    // 28px of padding above the list also shows content: 420 - 28 = 392 → only 8px of item 0.
    // Scroll it fully away instead, so the top starts cleanly at item 1.
    expect(scrollTo([400, 400, 400, 400], 4, 1180, 28, 100)).toBe(428);
    // A big part of the item still on screen reads as an ordinary scroll: leave it.
    expect(scrollTo([400, 400, 400, 400], 4, 1000, 28, 100)).toBe(600);
    // Nothing scrolled, nothing to hide.
    expect(scrollTo([200, 200, 200], 3, 1000, 28, 100)).toBe(0);
    // Scrolled less than the padding: the strip above is empty panel, not content.
    expect(scrollTo([500, 500], 2, 990, 28, 100)).toBe(10);
  });
});

describe('panelHeight (#536: the capture grows with its content, no empty panel early on)', () => {
  it('is only as tall as the items on screen plus room', () => {
    expect(panelHeight([300, 200, 200], 1, 1400, 80)).toBe(380);
    expect(panelHeight([300, 200, 200], 2, 1400, 80)).toBe(580);
  });
  it('stops at the full panel height, then the list scrolls inside it', () => {
    expect(panelHeight([600, 600, 600], 3, 1400, 80)).toBe(1400);
  });
  it('never collapses below the room when nothing is shown yet', () => {
    expect(panelHeight([300], 0, 1400, 80)).toBe(80);
  });
});

describe('PANELS (#313: light and dark captures, both readable)', () => {
  it('has readable text and sub text on both panels', () => {
    for (const p of Object.values(PANELS)) {
      expect(contrast(p.text, p.bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(p.sub, p.bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('picks light for some reels and dark for others', () => {
    const panels = Array.from({ length: 60 }, (_, i) => pickTheme(`주제 ${i}`).panel);
    expect(new Set(panels)).toEqual(new Set(['light', 'dark']));
  });
});
