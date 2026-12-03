import { describe, expect, it } from 'vitest';
import { cuesFor, sizzleLevel } from './cues.ts';
import { addFilling, closeLid, newGame, openLid, pour, takeOut, top } from './state.ts';
import type { GameState } from './types.ts';

const g = newGame();
const with_ = (patch: Partial<GameState>): GameState => ({ ...g, ...patch });
const summary = { perfect: 0, raw: 0, overdone: 0, burnt: 0, wasted: 0 };

describe('cuesFor', () => {
  it('is quiet when nothing happened', () => {
    expect(cuesFor(g, g)).toEqual([]);
  });

  it('sizzles when the lid closes', () => {
    expect(cuesFor(g, with_({ mold: { ...g.mold, closedAt: 5 } }))).toEqual(['close']);
  });

  it('dings when the lid opens on perfect breads, otherwise a plain open', () => {
    const closed = with_({ mold: { ...g.mold, closedAt: 5 } });
    const open = (b: Partial<typeof summary>) => with_({ lastBake: { ...summary, ...b } });
    expect(cuesFor(closed, open({ perfect: 2, raw: 1 }))).toEqual(['perfect']);
    expect(cuesFor(closed, open({ burnt: 3 }))).toEqual(['burnt']);
    expect(cuesFor(closed, open({ raw: 3 }))).toEqual(['open']);
  });

  it('rings the coin on a sale and chimes for a new customer', () => {
    const order = {
      id: 1,
      filling: 'redBean' as const,
      count: 1,
      arrivedAt: 0,
      patienceMs: 1,
      face: 0,
    };
    expect(cuesFor(g, with_({ stats: { ...g.stats, sold: 1 } }))).toEqual(['sale']);
    expect(cuesFor(g, with_({ customers: [order] }))).toEqual(['customer']);
  });
});

describe('sounds of the mold', () => {
  it('a filling dropped in goes plop, a bread lifted out goes pop', () => {
    const g = pour(newGame(), 0);
    expect(cuesFor(g, addFilling(g, 0, 'redBean'))).toEqual(['plop']);
    const baked = openLid(closeLid(top(addFilling(g, 0, 'redBean'), 0), 0), 9_000);
    expect(cuesFor(baked, takeOut(baked, 0))).toEqual(['pop']);
  });

  it('the sizzle grows louder as the bread heads toward burning', () => {
    expect(sizzleLevel(0)).toBeGreaterThan(0.3);
    expect(sizzleLevel(1)).toBeGreaterThan(sizzleLevel(0.3));
    expect(sizzleLevel(5)).toBeLessThanOrEqual(1);
  });
});

describe('goal cue', () => {
  it('plays once when today’s goal is reached', async () => {
    const { newGame } = await import('./state.ts');
    const { cuesFor } = await import('./cues.ts');
    const g = newGame();
    const hit = { ...g, stats: { ...g.stats, goalHit: true } };
    expect(cuesFor(g, hit)).toContain('goal');
    expect(cuesFor(hit, { ...hit, money: 1 })).not.toContain('goal');
  });
});
