import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, achievementsOf, doneCount } from './achievements.ts';
import { newGame } from './state.ts';
import type { GameState } from './types.ts';

const withStats = (s: Partial<GameState['stats']>): GameState => {
  const g = newGame();
  return { ...g, stats: { ...g.stats, ...s } };
};

describe('achievements', () => {
  it('a new game has none done, and every one has a name, a hint and a goal', () => {
    expect(doneCount(newGame())).toBe(0);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(12);
    for (const a of ACHIEVEMENTS) {
      expect(a.name).not.toBe('');
      expect(a.hint).not.toBe('');
      expect(a.goal).toBeGreaterThan(0);
    }
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('counts progress from stats and caps it at the goal', () => {
    const list = achievementsOf(withStats({ sold: 250 }));
    const hundred = list.find((a) => a.id === 'sold100')!;
    expect(hundred.done).toBe(true);
    expect(hundred.progress).toBe(hundred.goal);
    const five = list.find((a) => a.id === 'sold500')!;
    expect(five.done).toBe(false);
    expect(five.progress).toBe(250);
  });

  it('upgrades and open fillings count too', () => {
    const g = newGame();
    const done = (x: GameState, id: string) => achievementsOf(x).find((a) => a.id === id)!.done;
    expect(done(g, 'allFillings')).toBe(false);
    expect(
      done(
        { ...g, unlocked: ['redBean', 'custard', 'sweetPotato', 'choco', 'pizza', 'cheese'] },
        'allFillings',
      ),
    ).toBe(true);
    expect(done({ ...g, levels: { ...g.levels, recipe: 5 } }, 'sauce')).toBe(true);
  });
});
