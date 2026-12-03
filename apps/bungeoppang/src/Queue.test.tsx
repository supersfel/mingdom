import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { Order } from './game/types.ts';
import { stubPointing } from './test-drag.ts';

const now = 1_000_000;
const order = (i: number): Order => ({
  id: 800 + i,
  filling: 'redBean',
  count: 1,
  arrivedAt: now,
  patienceMs: 60_000,
  face: 0,
});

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

describe('a long line', () => {
  it('shows every waiting customer and how many are past the first three', () => {
    const g = newGame();
    localStorage.setItem(
      SAVE_KEY,
      save({ ...g, levels: { ...g.levels, sign: 6 }, customers: [0, 1, 2, 3, 4].map(order) }),
    );
    render(<App />);
    expect(screen.getAllByRole('button', { name: '팥 1개 건네기' })).toHaveLength(5);
    const more = screen.getByRole('button', { name: '줄 선 손님 2명 더 보기' });
    expect(more).toHaveTextContent('11');
    expect(more).toHaveAttribute('title', '팥 1개, 팥 1개');
  });

  it('has no extra chip for three or fewer', () => {
    localStorage.setItem(SAVE_KEY, save({ ...newGame(), customers: [0, 1].map(order) }));
    render(<App />);
    expect(screen.queryByRole('button', { name: /더 보기/ })).not.toBeInTheDocument();
  });
});
