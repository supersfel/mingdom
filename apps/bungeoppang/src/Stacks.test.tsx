import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { Bread } from './game/types.ts';
import { bagGone } from './test-bag.ts';
import { stubPointing } from './test-drag.ts';

const bread = (id: number, patch: Partial<Bread> = {}): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  ...patch,
});

beforeEach(() => {
  vi.spyOn(Date, 'now').mockImplementation(() => 1_000_000);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
  stubPointing();
  localStorage.setItem(
    SAVE_KEY,
    save({
      ...newGame(),
      tray: [
        bread(1),
        bread(2, { filling: 'custard' }),
        bread(3),
        bread(4),
        bread(5, { doneness: 'burnt' }),
        bread(6, { doneness: 'burnt' }),
      ],
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rack = () => within(screen.getByRole('region', { name: '진열대' }));

describe('the rack shows same breads as one pile', () => {
  it('one button per kind, with the count on piles', () => {
    render(<App />);
    expect(
      rack()
        .getAllByRole('button', { name: /붕어빵/ })
        .filter((b) => b.classList.contains('rack__item')),
    ).toHaveLength(3);
    expect(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵 3개' })).toHaveTextContent('×3');
    expect(rack().getByRole('button', { name: '딱 좋음 슈크림 붕어빵' })).not.toHaveTextContent(
      '×',
    );
  });

  it('a tap picks one more, and after the last one clears the pile', async () => {
    const user = userEvent.setup();
    render(<App />);
    const pile = () => rack().getByRole('button', { name: /^딱 좋음 팥 붕어빵 3개/ });
    await user.click(pile());
    expect(pile()).toHaveAccessibleName('딱 좋음 팥 붕어빵 3개 · 1개 골랐어요');
    expect(pile()).toHaveAttribute('aria-pressed', 'true');
    await user.click(pile());
    await user.click(pile());
    expect(pile()).toHaveAccessibleName('딱 좋음 팥 붕어빵 3개 · 3개 골랐어요');
    await user.click(pile());
    expect(pile()).toHaveAccessibleName('딱 좋음 팥 붕어빵 3개');
    expect(pile()).toHaveAttribute('aria-pressed', 'false');
  });

  it('picked breads from a pile are handed to a customer together', async () => {
    const user = userEvent.setup();
    const g = JSON.parse(localStorage.getItem(SAVE_KEY)!) as ReturnType<typeof newGame>;
    g.customers = [
      { id: 9, filling: 'redBean', count: 2, arrivedAt: 1_000_000, patienceMs: 90_000, face: 0 },
    ];
    localStorage.setItem(SAVE_KEY, JSON.stringify(g));
    render(<App />);
    const pile = () => rack().getByRole('button', { name: /^딱 좋음 팥 붕어빵 3개/ });
    await user.click(pile());
    await user.click(pile());
    await user.click(screen.getByRole('button', { name: '팥 2개 건네기' }));
    await bagGone();
    expect(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵' })).toBeInTheDocument();
  });
});
