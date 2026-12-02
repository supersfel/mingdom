import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { SAVE_KEY } from './game/save.ts';

let now = 1_000_000;

beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 884 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const slot = (n: number) => screen.getByRole('button', { name: new RegExp(`^${n}번 칸`) });

describe('App', () => {
  it('opens on the shop with the money counter', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: '붕어빵 가게' })).toBeInTheDocument();
    expect(screen.getByLabelText('가진 돈 0원')).toBeInTheDocument();
  });

  it('switches between the three tabs', async () => {
    const user = userEvent.setup();
    render(<App />);
    const nav = screen.getByRole('navigation', { name: '메인 탭' });

    await user.click(within(nav).getByRole('tab', { name: '상점' }));
    expect(within(nav).getByRole('tab', { name: '상점' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { name: '상점' })).toBeInTheDocument();

    await user.click(within(nav).getByRole('tab', { name: '기록' }));
    expect(await screen.findByRole('heading', { name: '기록' })).toBeInTheDocument();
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

  it('closing the lid for 30 seconds bakes a perfect bread', async () => {
    const user = userEvent.setup();
    render(<App />);
    for (let i = 0; i < 3; i++) await user.click(slot(1));

    await user.click(screen.getByRole('button', { name: '뚜껑 닫기' }));
    expect(screen.getByRole('status')).toHaveTextContent('굽는 중');

    now += 30_000;
    await user.click(screen.getByRole('button', { name: '뚜껑 열기' }));
    expect(screen.getByRole('status')).toHaveTextContent('딱 좋게');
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
    now += 70_000;
    await resize(884);
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(within(tray).getByRole('img', { name: '탐 팥 붕어빵' })).toBeInTheDocument();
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
