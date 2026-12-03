import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { Filling } from './game/types.ts';

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
});
afterEach(cleanup);

const bowlNames = () =>
  within(screen.getByRole('group', { name: '소 그릇' }))
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label')?.replace(/ \(\d+원\).*/, ''));

describe('filling bowls', () => {
  it('shows the open fillings plus the next one to buy', () => {
    render(<App />);
    expect(bowlNames()).toEqual(['팥', '슈크림', '고구마 (상점에서 열어요)']);
  });

  it('grows as fillings are bought, up to all eight', () => {
    const unlocked: Filling[] = [
      'redBean',
      'custard',
      'sweetPotato',
      'choco',
      'pizza',
      'cheese',
      'pumpkin',
      'greenTea',
    ];
    localStorage.setItem(SAVE_KEY, save({ ...newGame(), unlocked }));
    render(<App />);
    expect(bowlNames()).toEqual([
      '팥',
      '슈크림',
      '고구마',
      '초코',
      '피자',
      '치즈',
      '단호박',
      '녹차',
    ]);
  });
});
