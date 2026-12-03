import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { GameState } from './game/types.ts';
import { stubPointing } from './test-drag.ts';

const now = 1_000_000;
const seed = (patch: Partial<GameState>) =>
  localStorage.setItem(SAVE_KEY, save({ ...newGame(), ...patch }));

beforeEach(() => {
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
  stubPointing();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('debt', () => {
  it('shows money below zero as debt', () => {
    seed({ money: -1_200 });
    render(<App />);
    const badge = screen.getByLabelText('가진 돈 -1,200원 (빚)');
    expect(badge).toHaveTextContent('빚');
  });

  it('says how much interest this bake cost', () => {
    const g = newGame();
    seed({
      money: -1_260,
      mold: {
        ...g.mold,
        slots: g.mold.slots.map((s, i) =>
          i === 0 ? { stage: 'topped', filling: 'redBean', level: 1, top: 1 } : s,
        ),
        closedAt: now,
        interest: 60,
      },
    });
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('빚 이자 60원');
  });

  it('still lets you pour batter at 0원', () => {
    seed({ money: 0 });
    render(<App />);
    expect(screen.queryByText(/재료 살 돈이 모자라요/)).not.toBeInTheDocument();
  });
});
