import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import { POUR_FULL_MS } from './game/pour.ts';
import type { GameState } from './game/types.ts';
import { serveWithBag } from './test-bag.ts';
import { dragTo, stubPointing } from './test-drag.ts';

let now = 1_000_000;
const today = () => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const seed = (patch: Partial<GameState>, stats: Partial<GameState['stats']> = {}) => {
  const g = newGame();
  localStorage.setItem(
    SAVE_KEY,
    save({ ...g, ...patch, stats: { ...g.stats, day: today(), ...stats } }),
  );
};

beforeEach(() => {
  now = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
  stubPointing();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const slot = (n: number) => screen.getByRole('button', { name: new RegExp(`^${n}번 칸`) });
const kettle = () => screen.getByRole('button', { name: /반죽 주전자/ });
const bowl = () => screen.getByRole('button', { name: /^팥 \(/ });
const wait = (ms: number) => {
  now += ms;
};
const fold = async (width: number) => {
  await act(async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    window.dispatchEvent(new Event('resize'));
    await new Promise((r) => requestAnimationFrame(r));
  });
};

describe("today's goal", () => {
  it('shows how far today is from the goal next to the money', () => {
    seed({}, { earnedToday: 1_400, goal: 2_000 });
    render(<App />);
    expect(screen.getByLabelText('오늘 목표 2,000원 중 1,400원')).toBeInTheDocument();
  });

  it('celebrates reaching it', async () => {
    seed(
      {
        tray: [{ id: 1, filling: 'redBean', doneness: 'perfect' }],
        customers: [
          { id: 9, filling: 'redBean', count: 1, arrivedAt: now, patienceMs: 60_000, face: 0 },
        ],
      },
      { earnedToday: 1_500, goal: 2_000 },
    );
    render(<App />);
    await serveWithBag(userEvent.setup(), '팥 1개 건네기');
    expect(screen.getByText(/오늘 목표 달성/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^오늘 목표 달성 [\d,]+원$/)).toBeInTheDocument();
  });
});

describe('a streak of perfect bakes', () => {
  it('says so after the bake, with the bonus', async () => {
    seed({}, { streak: 1 });
    render(<App />);
    await dragTo(kettle(), slot(1), POUR_FULL_MS, wait);
    await dragTo(bowl(), slot(1));
    await dragTo(kettle(), slot(1), POUR_FULL_MS, wait);
    await fold(412);
    now += 9_000;
    await fold(940);
    await act(() => new Promise((r) => setTimeout(r, 500)));
    expect(screen.getByRole('status')).toHaveTextContent('연속 2번 딱 좋음! +100원');
  });
});

describe('records', () => {
  it('name the shop by its reputation', async () => {
    seed({}, { reputation: 42 });
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: '기록' }));
    expect(screen.getByText('동네 단골집')).toBeInTheDocument();
  });
});

describe('leaving the shop open past midnight (#716)', () => {
  const DAY_MS = 24 * 60 * 60_000;
  const saved = () => JSON.parse(localStorage.getItem(SAVE_KEY) ?? '{}') as GameState;
  const waiting = {
    id: 7,
    filling: 'redBean' as const,
    count: 1,
    arrivedAt: 1_000_000,
    patienceMs: 2 * DAY_MS,
    face: 0,
  };
  const yesterday = { earnedToday: 9_000, bestDay: 10_000, goal: 8_000, goalHit: true };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const sleepOneDay = () => {
    now += DAY_MS;
    act(() => vi.advanceTimersByTime(1_000));
  };

  it('starts a new day without reopening the app', () => {
    seed({ money: 5_000, customers: [waiting] }, { ...yesterday, reputation: 40 });
    render(<App />);
    sleepOneDay();
    expect(screen.getByLabelText('오늘 목표 9,000원 중 0원')).toBeInTheDocument();
    expect(saved().stats).toMatchObject({
      day: today(),
      earnedToday: 0,
      goalHit: false,
      bestDay: 10_000,
      reputation: 40,
    });
    expect(saved().money).toBe(5_000);
    expect(saved().customers.some((c) => c.id === 7)).toBe(true);
  });

  it('does so while the lid is shut too', () => {
    seed(
      {
        mold: {
          slots: [
            { stage: 'topped', filling: 'redBean', level: 1, top: 1 },
            { stage: 'empty' },
            { stage: 'empty' },
            { stage: 'empty' },
          ],
          closedAt: now,
          fresh: [],
        },
      },
      yesterday,
    );
    render(<App />);
    sleepOneDay();
    expect(saved().stats).toMatchObject({ day: today(), earnedToday: 0 });
  });

  it('keeps the line when the phone slept with the app open (#717)', () => {
    seed({ customers: [{ ...waiting, patienceMs: 60_000 }] }, { reputation: 40 });
    render(<App />);
    const show = (hidden: boolean) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
    };
    show(true);
    // Frozen by the phone: no timer runs for an hour, and the page is back in sight before one does.
    now += 60 * 60_000;
    show(false);
    now += 1_000;
    act(() => vi.advanceTimersByTime(1_000));
    expect(saved().customers.some((c) => c.id === 7)).toBe(true);
    expect(saved().stats).toMatchObject({ missed: 0, reputation: 40 });
  });
});
