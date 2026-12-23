import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { App } from './App.tsx';
import { BROKEN_KEY, save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { GameState } from './game/types.ts';
import { today, useGame } from './useGame.ts';

let now = 1_000_000;
beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

const game = (patch: Partial<GameState> = {}, stats: Partial<GameState['stats']> = {}) => {
  const g = newGame();
  return { ...g, ...patch, stats: { ...g.stats, day: today(), ...stats } };
};
const stored = () => JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as GameState;
const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
};
/** Another window of the game (installed app next to a browser tab) saves its progress. */
const otherWindowSaves = (g: GameState, tell = true) => {
  now += 1_000;
  const newValue = save(g, now);
  localStorage.setItem(SAVE_KEY, newValue);
  if (tell) {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: SAVE_KEY, newValue }));
    });
  }
};

describe('the game open in two windows', () => {
  it('a window out of sight never writes its old state over the one being played', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const waiting = {
      id: 7,
      filling: 'redBean' as const,
      count: 1,
      arrivedAt: now,
      patienceMs: 60_000,
      face: 0,
    };
    localStorage.setItem(SAVE_KEY, save(game({ money: 1_000, customers: [waiting] })));
    render(<App />);
    setHidden(true);
    otherWindowSaves(game({ money: 50_000 }));
    for (let i = 0; i < 3; i++) {
      now += 1_000;
      act(() => vi.advanceTimersByTime(1_000));
    }
    expect(stored().money).toBe(50_000);
  });

  it('shows the newest progress when it comes back in sight', () => {
    localStorage.setItem(SAVE_KEY, save(game({ money: 1_000 })));
    const { result } = renderHook(() => useGame());
    setHidden(true);
    otherWindowSaves(game({ money: 50_000 }));
    setHidden(false);
    expect(result.current[0].money).toBe(50_000);
    expect(stored().money).toBe(50_000);
  });

  it('follows the other window while both are in sight, without echoing it back', () => {
    const { result } = renderHook(() => useGame());
    otherWindowSaves(game({ money: 7_000 }));
    expect(result.current[0].money).toBe(7_000);
    const text = localStorage.getItem(SAVE_KEY);
    now += 5_000;
    expect(localStorage.getItem(SAVE_KEY)).toBe(text);
    act(() => result.current[1]((g) => ({ ...g, money: g.money + 500 })));
    expect(stored().money).toBe(7_500);
  });

  it('checks before writing, even if it was not told (a frozen tab waking up)', () => {
    const { result } = renderHook(() => useGame());
    otherWindowSaves(game({ money: 50_000 }), false);
    act(() => result.current[1]((g) => ({ ...g, nextId: g.nextId + 1 })));
    expect(stored().money).toBe(50_000);
    expect(result.current[0].money).toBe(50_000);
  });

  it('keeps saving on its own when it is the only window, in sight or not', () => {
    const { result } = renderHook(() => useGame());
    setHidden(true);
    act(() => result.current[1]((g) => ({ ...g, money: 1_234 })));
    expect(stored().money).toBe(1_234);
  });
});

describe('a save this version cannot read', () => {
  // An older copy of the app (offline shell) meets a save with a filling it does not know.
  const newer = () => JSON.stringify({ ...game({ money: 90_000 }), unlocked: ['redBean', 'mint'] });

  it('is kept aside instead of being overwritten by the new game', () => {
    const text = newer();
    localStorage.setItem(SAVE_KEY, text);
    renderHook(() => useGame());
    expect(localStorage.getItem(BROKEN_KEY)).toBe(text);
    expect(stored().version).toBe(1);
  });

  it('comes back once a version that can read it runs', () => {
    localStorage.setItem(BROKEN_KEY, save(game({ money: 90_000 }, { sold: 300 })));
    localStorage.setItem(SAVE_KEY, save(game({ money: 3_000 }, { sold: 2 })));
    const { result } = renderHook(() => useGame());
    expect(result.current[0].money).toBe(90_000);
    expect(localStorage.getItem(BROKEN_KEY)).toBeNull();
  });

  it('does not replace a shop that has since gone further', () => {
    const aside = save(game({ money: 90_000 }, { sold: 3 }));
    localStorage.setItem(BROKEN_KEY, aside);
    localStorage.setItem(SAVE_KEY, save(game({ money: 3_000 }, { sold: 200 })));
    const { result } = renderHook(() => useGame());
    expect(result.current[0].money).toBe(3_000);
    expect(localStorage.getItem(BROKEN_KEY)).toBe(aside);
  });
});
