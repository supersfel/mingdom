import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { Bread, GameState, Order } from './game/types.ts';
import { bagGone } from './test-bag.ts';
import { stubPointing } from './test-drag.ts';

const now = 1_000_000;
const bread = (id: number, patch: Partial<Bread> = {}): Bread => ({
  id,
  filling: 'redBean',
  doneness: 'perfect',
  ...patch,
});
const order = (patch: Partial<Order> = {}): Order => ({
  id: 9,
  filling: 'redBean',
  count: 2,
  arrivedAt: now,
  patienceMs: 90_000,
  face: 0,
  ...patch,
});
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

const rack = () => within(screen.getByRole('region', { name: '진열대' }));
const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: '팥 2개 건네기' }));
  return screen.getByRole('dialog', { name: '팥 2개 봉투' });
};

describe('the paper bag', () => {
  it('opens from the ticket, takes breads you tap on the rack, and goes out when full', async () => {
    const user = userEvent.setup();
    seed({ money: 0, tray: [bread(1), bread(2), bread(3)], customers: [order()] });
    render(<App />);
    const bag = await open(user);
    expect(bag).toHaveTextContent('0 / 2개');
    await user.click(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵 3개' }));
    expect(bag).toHaveTextContent('1 / 2개 · 1개 더 담아요');
    expect(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵 2개' })).toBeInTheDocument();
    await user.click(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵 2개' }));
    expect(bag).toHaveTextContent('딱 맞아요');
    await bagGone();
    expect(screen.getByLabelText(/^가진 돈 [\d,]+원$/)).toHaveAccessibleName('가진 돈 1,400원');
    expect(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵' })).toBeInTheDocument();
  });

  it('turns away another filling with a message, and a bread can be taken back out', async () => {
    const user = userEvent.setup();
    seed({
      tray: [bread(1), bread(2, { filling: 'custard' })],
      customers: [order()],
    });
    render(<App />);
    const bag = await open(user);
    await user.click(rack().getByRole('button', { name: '딱 좋음 슈크림 붕어빵' }));
    expect(screen.getByRole('alert')).toHaveTextContent('팥 2개만 담을 수 있어요');
    expect(bag).toHaveTextContent('0 / 2개');
    await user.click(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵' }));
    expect(bag).toHaveTextContent('1 / 2개');
    await user.click(within(bag).getByRole('button', { name: '딱 좋음 팥 붕어빵 빼기' }));
    expect(bag).toHaveTextContent('0 / 2개');
    expect(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵' })).toBeInTheDocument();
  });

  it('closing it keeps every bread on the rack', async () => {
    const user = userEvent.setup();
    seed({ tray: [bread(1), bread(2), bread(3)], customers: [order()] });
    render(<App />);
    await open(user);
    await user.click(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵 3개' }));
    await user.click(screen.getByRole('button', { name: '봉투 닫기' }));
    expect(screen.queryByRole('dialog', { name: /봉투/ })).toBeNull();
    expect(rack().getByRole('button', { name: '딱 좋음 팥 붕어빵 3개' })).toBeInTheDocument();
  });

  it('does not open for an order nothing on the rack fits', async () => {
    const user = userEvent.setup();
    seed({ tray: [bread(1, { filling: 'custard' })], customers: [order()] });
    render(<App />);
    await user.click(screen.getByRole('button', { name: '팥 2개 건네기' }));
    expect(screen.queryByRole('dialog', { name: /봉투/ })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('팥 붕어빵이 2개 더 필요해요');
  });

  it('opens already holding the breads picked on the rack first', async () => {
    const user = userEvent.setup();
    seed({ tray: [bread(1), bread(2), bread(3)], customers: [order()] });
    render(<App />);
    const pile = () => rack().getByRole('button', { name: /^딱 좋음 팥 붕어빵 3개/ });
    await user.click(pile());
    await user.click(pile());
    const bag = await open(user);
    expect(bag).toHaveTextContent('딱 맞아요');
    await bagGone();
  });
});
