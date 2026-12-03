import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';

let now = 1_000_000;

beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const fold = async (width: number) => {
  await act(async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    window.dispatchEvent(new Event('resize'));
    await new Promise((r) => requestAnimationFrame(r));
  });
};

const slot = (n: number) => screen.getByRole('button', { name: new RegExp(`^${n}번 칸`) });

describe('App', () => {
  it('opens on the shop with the money counter', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: '붕어빵 가게' })).toBeInTheDocument();
    expect(screen.getByLabelText('가진 돈 3,000원')).toBeInTheDocument();
  });

  it('opens the store and records as sheets over the mold', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '상점' }));
    const store = screen.getByRole('dialog', { name: '상점' });
    expect(within(store).getByRole('heading', { name: '상점' })).toBeInTheDocument();
    await user.click(within(store).getByRole('button', { name: '닫기' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '기록' }));
    expect(screen.getByRole('dialog', { name: '기록' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('baking', () => {
  it('tapping a slot pours batter, adds filling, then tops it', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 비어 있음');
    await user.click(slot(1));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 반죽');
    await user.click(slot(1));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 팥 소');
    await user.click(slot(1));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 덮음 (팥)');
  });

  it('on a phone that cannot fold, the lid button bakes: 30 seconds is perfect', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 412 });
    const user = userEvent.setup();
    render(<App />);
    for (let i = 0; i < 3; i++) await user.click(slot(1));

    await user.click(screen.getByRole('button', { name: '뚜껑 닫기' }));
    expect(screen.getByRole('status')).toHaveTextContent('굽는 중');
    expect(screen.getByRole('timer', { name: '굽기 타이머' })).toHaveTextContent('0초');

    now += 9_000;
    await user.click(screen.getByRole('button', { name: '뚜껑 열기' }));
    expect(screen.getByRole('status')).toHaveTextContent('딱 좋게');
    // The bread waits in its cavity until you lift it onto the rack.
    expect(slot(1)).toHaveAccessibleName('1번 칸: 딱 좋음 팥 붕어빵 꺼내기');
    await user.click(slot(1));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 비어 있음');
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(within(tray).getByRole('img', { name: '딱 좋음 팥 붕어빵' })).toBeInTheDocument();
  });

  it('folding the phone closes the lid and unfolding opens it', async () => {
    const user = userEvent.setup();
    render(<App />);
    for (let i = 0; i < 3; i++) await user.click(slot(1));

    const resize = async (w: number) => {
      await act(async () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
        window.dispatchEvent(new Event('resize'));
        await new Promise((r) => requestAnimationFrame(r));
      });
    };
    await resize(412);
    expect(screen.getByRole('status')).toHaveTextContent('굽는 중');
    now += 20_000;
    await resize(940);
    // The lid opens once the unfolded screen has settled.
    await act(() => new Promise((r) => setTimeout(r, 500)));
    // Burnt to cinders: black ash stays in the cavity until swept out, never on the rack.
    expect(slot(1)).toHaveAccessibleName('1번 칸: 타서 재가 됐어요 · 치우기');
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(within(tray).queryByRole('img')).toBeNull();
    await user.click(slot(1));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 비어 있음');
  });

  it('fold mode: no lid buttons at all; the cover screen shows the timer', async () => {
    const user = userEvent.setup();
    render(<App />);
    for (let i = 0; i < 3; i++) await user.click(slot(1));
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    expect(screen.getByText('폰을 접으면 뚜껑이 닫혀요')).toBeInTheDocument();
    await fold(412);
    expect(screen.getByRole('timer', { name: '굽기 타이머' })).toHaveTextContent('0초');
    expect(screen.getByRole('status')).toHaveTextContent('굽는 중');
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    now += 9_000;
    await fold(940);
    await act(() => new Promise((r) => setTimeout(r, 500)));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 딱 좋음 팥 붕어빵 꺼내기');
  });

  it('button mode: folding never touches the lid, only the buttons do', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '기록' }));
    const mode = screen.getByRole('switch', { name: '폰을 접어서 굽기' });
    expect(mode).toBeChecked();
    await user.click(mode);
    await user.keyboard('{Escape}');
    for (let i = 0; i < 3; i++) await user.click(slot(1));
    expect(screen.queryByText('폰을 접으면 뚜껑이 닫혀요')).toBeNull();
    await fold(412);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(slot(1)).toHaveAccessibleName('1번 칸: 덮음 (팥)');
    await user.click(screen.getByRole('button', { name: '뚜껑 닫기' }));
    now += 9_000;
    await fold(940);
    await act(() => new Promise((r) => setTimeout(r, 500)));
    // Unfolding does not open it either.
    expect(screen.getByRole('timer', { name: '굽기 타이머' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '뚜껑 열기' }));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 딱 좋음 팥 붕어빵 꺼내기');
  });

  it('charges for batter and filling', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(slot(1));
    await user.click(slot(1));
    expect(screen.getByLabelText('가진 돈 2,800원')).toBeInTheDocument();
  });

  it('fold mode, folded with nothing to bake: the shut lid says to unfold', async () => {
    render(<App />);
    await fold(412);
    expect(screen.queryByRole('region', { name: '진열대' })).toBeNull();
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('폰을 펴서 반죽을 부어요');
    expect(
      screen.getByText(/폰을 펴서 반죽을 부어요/, { selector: ':not(.sr-only)' }),
    ).toBeVisible();
  });

  it('a foldable phone started folded shows the shut lid, not a plain phone', () => {
    localStorage.setItem('bungeoppang:foldable', '1');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 412 });
    render(<App />);
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    expect(screen.queryByRole('region', { name: '진열대' })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('폰을 펴서 반죽을 부어요');
  });

  it('fills every slot one step with one button', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: '한 번에 채우기' }));
    expect(slot(3)).toHaveAccessibleName('3번 칸: 반죽');
  });

  it('remembers the game after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(slot(2));
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    unmount();
    expect(localStorage.getItem(SAVE_KEY)).toContain('batter');

    render(<App />);
    expect(slot(2)).toHaveAccessibleName('2번 칸: 반죽');
  });
});

describe('money for ingredients', () => {
  it('says so when there is not enough for batter', () => {
    localStorage.setItem(
      SAVE_KEY,
      save({ ...newGame(), money: 150, tray: [{ id: 1, filling: 'redBean', doneness: 'raw' }] }),
    );
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('재료 살 돈이 모자라요');
  });

  it('a neighbour lends money when nothing is left to bake or sell', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    localStorage.setItem(SAVE_KEY, save({ ...newGame(), money: 0 }));
    render(<App />);
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByLabelText('가진 돈 1,000원')).toBeInTheDocument();
    vi.useRealTimers();
  });
});
