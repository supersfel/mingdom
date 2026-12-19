import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import { stubPointing } from './test-drag.ts';

const start = (sign: number) => {
  const g = newGame();
  localStorage.setItem(SAVE_KEY, save({ ...g, levels: { ...g.levels, sign } }));
};

beforeEach(() => {
  vi.spyOn(Date, 'now').mockImplementation(() => 1_000_000);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 475 });
  stubPointing();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const stall = (c: HTMLElement) => c.querySelector('.stall') as HTMLElement;

// #648: from sign level 3 a sign hangs in the middle of the top strip. On a narrow screen the
// money and menu buttons sit right there, so the stall must leave room for it.
describe('the top sign never sits on the money or the menu', () => {
  it('marks the stall when a sign hangs at the top', () => {
    start(5);
    const { container } = render(<App />);
    expect(stall(container)).toHaveClass('stall--signed');
  });

  it('the wooden sign counts too', () => {
    start(3);
    const { container } = render(<App />);
    expect(stall(container)).toHaveClass('stall--signed');
  });

  it('no sign, no extra room', () => {
    start(2);
    const { container } = render(<App />);
    expect(stall(container)).not.toHaveClass('stall--signed');
  });
});
