import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { serveWithBag } from './test-bag.ts';
import { dragTo, stubPointing } from './test-drag.ts';
import { newGame } from './game/state.ts';
import type { Bread, GameState } from './game/types.ts';

let now = 1_000_000;

const seed = (patch: Partial<GameState>) =>
  localStorage.setItem(SAVE_KEY, save({ ...newGame(), ...patch }));
const bread = (id: number, doneness: Bread['doneness']): Bread => ({
  id,
  filling: 'redBean',
  doneness,
});
const customer = (count: number) => ({
  id: 50,
  filling: 'redBean' as const,
  count,
  arrivedAt: now,
  patienceMs: 60_000,
  face: 1,
});

beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  vi.spyOn(Math, 'random').mockReturnValue(0.1);
  localStorage.clear();
  stubPointing();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('customers', () => {
  it('show up over time with what they want', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    render(<App />);
    const line = screen.getByRole('region', { name: '손님' });
    expect(within(line).getByText('손님을 기다리는 중이에요')).toBeInTheDocument();

    now += 16_000;
    act(() => vi.advanceTimersByTime(1_000));
    expect(within(line).getByText('팥 1개')).toBeInTheDocument();
  });

  it('love a crispy edge: the normal price, but the shop gets known for it', async () => {
    seed({ money: 0, tray: [{ ...bread(1, 'perfect'), wings: true }], customers: [customer(1)] });
    render(<App />);
    await serveWithBag(userEvent.setup(), '팥 1개 건네기');
    expect(screen.getByLabelText('가진 돈 700원')).toBeInTheDocument();
    expect(screen.getByText(/바삭 테두리 · 평판 \+3/)).toBeInTheDocument();
  });

  it('pay for the best matching breads when served', async () => {
    seed({ money: 0, tray: [bread(1, 'raw'), bread(2, 'perfect')], customers: [customer(1)] });
    render(<App />);
    await serveWithBag(userEvent.setup(), '팥 1개 건네기');
    expect(screen.getByLabelText('가진 돈 700원')).toBeInTheDocument();
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(within(tray).getByRole('img', { name: '덜 익음 팥 붕어빵' })).toBeInTheDocument();
    expect(within(tray).queryByRole('img', { name: '딱 좋음 팥 붕어빵' })).not.toBeInTheDocument();
  });

  it('say how many more breads are needed', async () => {
    seed({ money: 0, tray: [bread(1, 'perfect')], customers: [customer(2)] });
    render(<App />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '팥 2개 건네기' }));
    expect(screen.getByRole('dialog', { name: '팥 2개 봉투' })).toHaveTextContent('0 / 2개');
    await user.click(screen.getByRole('button', { name: '알아서 담기' }));
    expect(screen.getByRole('alert')).toHaveTextContent('팥 2개 붕어빵이 1개 더 필요해요');
    expect(screen.getByRole('dialog', { name: '팥 2개 봉투' })).toHaveTextContent('1 / 2개');
    expect(screen.getByLabelText('가진 돈 0원')).toBeInTheDocument();
  });
});

describe('the tray', () => {
  it('lets you pick burnt bread and throw it away', async () => {
    const user = userEvent.setup();
    seed({ tray: [bread(1, 'burnt'), bread(2, 'perfect')] });
    render(<App />);
    const tray = screen.getByRole('region', { name: '진열대' });
    await user.click(within(tray).getByRole('button', { name: '새까맣게 탄 팥 붕어빵' }));
    expect(within(tray).getByRole('button', { name: '새까맣게 탄 팥 붕어빵' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(tray).getByRole('button', { name: '고른 1개 쓰레기통에 버리기' }));
    expect(
      within(tray).queryByRole('button', { name: '새까맣게 탄 팥 붕어빵' }),
    ).not.toBeInTheDocument();
  });
});

describe('a customer wishing for a locked filling', () => {
  it('says it needs the store, and tapping the ticket opens the store', async () => {
    seed({ customers: [{ ...customer(1), filling: 'pizza' }] });
    const user = userEvent.setup({ advanceTimers: () => undefined });
    render(<App />);
    const ticket = screen.getByRole('button', { name: '피자 1개 · 상점에서 열면 팔 수 있어요' });
    expect(within(ticket).getByText('잠김')).toBeInTheDocument();
    await user.click(ticket);
    expect(screen.getByRole('dialog', { name: '상점' })).toBeInTheDocument();
  });

  it('wait without losing patience while the app is out of sight, and while folded shut', async () => {
    vi.useFakeTimers({
      toFake: ['setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'],
    });
    seed({ customers: [customer(1)] });
    render(<App />);
    const hide = (hidden: boolean) =>
      act(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      });
    hide(true);
    for (let i = 0; i < 90; i++) {
      now += 1_000;
      act(() => vi.advanceTimersByTime(1_000));
    }
    hide(false);
    const resize = (w: number) =>
      act(async () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
        window.dispatchEvent(new Event('resize'));
        vi.advanceTimersToNextFrame();
      });
    await resize(412);
    for (let i = 0; i < 90; i++) {
      now += 1_000;
      act(() => vi.advanceTimersByTime(1_000));
    }
    await resize(940);
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole('button', { name: '팥 1개 건네기' })).toBeInTheDocument();
  });
});

describe('a customer who cares about the edge', () => {
  it('says so on the ticket and turns down the other kind', async () => {
    seed({ money: 0, tray: [bread(1, 'perfect')], customers: [{ ...customer(1), edge: 'with' }] });
    render(<App />);
    const ticket = screen.getByRole('button', { name: '팥 1개 · 테두리 바삭 건네기' });
    expect(within(ticket).getByText('테두리 바삭')).toBeInTheDocument();
    await userEvent.click(ticket);
    expect(screen.getByRole('alert')).toHaveTextContent('테두리 바삭 팥 붕어빵이 1개 더 필요해요');
  });

  it('happily takes one without the edge when that is what they want', async () => {
    seed({
      money: 0,
      tray: [{ ...bread(1, 'perfect'), wings: true }, bread(2, 'perfect')],
      customers: [{ ...customer(1), edge: 'without' }],
    });
    render(<App />);
    await serveWithBag(userEvent.setup(), '팥 1개 · 테두리 없이 건네기');
    expect(screen.getByText(/취향 팁/)).toBeInTheDocument();
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(within(tray).getByRole('img', { name: /테두리 바삭/ })).toBeInTheDocument();
  });
});

describe('mistakes (not just right, or no batter on top)', () => {
  it('handed to a customer: they storm off, pay nothing, and the shop loses reputation', async () => {
    const user = userEvent.setup();
    seed({ money: 0, tray: [bread(1, 'raw')], customers: [customer(1)] });
    render(<App />);
    const tray = screen.getByRole('region', { name: '진열대' });
    await user.click(within(tray).getByRole('button', { name: '덜 익음 팥 붕어빵' }));
    await user.click(screen.getByRole('button', { name: '팥 1개 건네기' }));
    expect(screen.getByRole('dialog', { name: '팥 1개 봉투' })).toHaveTextContent(
      '이걸 줘도 될까요?',
    );
    await user.click(screen.getByRole('button', { name: '그래도 건네기' }));
    expect(screen.getByRole('alert')).toHaveTextContent('손님이 화났어요');
    expect(screen.getByLabelText('가진 돈 0원')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '팥 1개 건네기' })).toBeNull();
  });

  it('are dragged into the trash can', async () => {
    seed({ tray: [bread(1, 'overdone'), bread(2, 'perfect')] });
    render(<App />);
    const tray = screen.getByRole('region', { name: '진열대' });
    const trash = within(tray).getByRole('button', { name: /쓰레기통/ });
    await dragTo(within(tray).getByRole('button', { name: '조금 탐 팥 붕어빵' }), trash);
    expect(within(tray).queryByRole('button', { name: '조금 탐 팥 붕어빵' })).toBeNull();
    expect(within(tray).getByRole('button', { name: '딱 좋음 팥 붕어빵' })).toBeInTheDocument();
  });

  it('a bread baked without its top layer shows its filling and must go too', () => {
    seed({ tray: [{ ...bread(1, 'perfect'), open: true }] });
    render(<App />);
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(
      within(tray).getByRole('img', { name: '위가 빈 딱 좋음 팥 붕어빵' }),
    ).toBeInTheDocument();
  });
});

describe('the rack summary', () => {
  it('says how many of each kind are on the rack', () => {
    seed({
      tray: [
        bread(1, 'perfect'),
        { ...bread(2, 'perfect'), wings: true },
        { ...bread(3, 'perfect'), filling: 'custard' },
        bread(4, 'raw'),
      ],
    });
    render(<App />);
    const list = screen.getByRole('list', { name: '진열대에 있는 것' });
    expect(within(list).getByLabelText('팥 2개, 테두리 바삭 1개')).toBeInTheDocument();
    expect(within(list).getByLabelText('슈크림 1개')).toBeInTheDocument();
    expect(within(list).getByLabelText('버릴 실수 빵 1개')).toBeInTheDocument();
  });
});
