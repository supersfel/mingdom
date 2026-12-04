import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { perfectRate } from './game/state.ts';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import type { GameState } from './game/types.ts';
import { today } from './useGame.ts';

const seed = (patch: Partial<GameState>) =>
  localStorage.setItem(SAVE_KEY, save({ ...newGame(), ...patch }));

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function openTab(name: string) {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name }));
  expect(screen.getByRole('dialog', { name })).toBeInTheDocument();
  return user;
}

describe('perfectRate', () => {
  it('is the share of perfect breads, or null before baking', () => {
    expect(perfectRate({ ...newGame().stats, baked: 0 })).toBeNull();
    expect(perfectRate({ ...newGame().stats, baked: 3, perfect: 2 })).toBe(67);
  });
});

describe('Store', () => {
  it('lists every upgrade with its price', async () => {
    seed({ money: 3_000 });
    await openTab('상점');
    const list = screen.getByRole('list', { name: '업그레이드' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(11);
    expect(within(list).getByRole('button', { name: '센 불 4,000원에 사기' })).toBeDisabled();
    expect(within(list).queryByRole('listitem', { name: '슈크림' })).toBeNull();
    expect(within(list).getByRole('button', { name: '더 큰 틀 1,500원에 사기' })).toBeEnabled();
    expect(within(list).getByRole('button', { name: '피자 소 8,000원에 사기' })).toBeDisabled();
    expect(within(list).getByRole('button', { name: '고구마 소 3,000원에 사기' })).toBeEnabled();
    expect(within(list).getByRole('button', { name: '치즈 소 12,000원에 사기' })).toBeDisabled();
    expect(within(list).getByRole('button', { name: '비법 소스 6,000원에 사기' })).toBeDisabled();
    expect(within(list).getByText('5,000원 더 필요해요')).toBeInTheDocument();
  });

  it('buys an upgrade, takes the money and shows the next level', async () => {
    seed({ money: 3_000 });
    const user = await openTab('상점');
    await user.click(screen.getByRole('button', { name: '더 큰 틀 1,500원에 사기' }));
    const sheet = screen.getByRole('dialog', { name: '상점' });
    expect(within(sheet).getByLabelText('가진 돈 1,500원')).toBeInTheDocument();
    const card = screen.getByRole('listitem', { name: '더 큰 틀' });
    expect(within(card).getByText('1단계 / 2')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: '더 큰 틀 4,000원에 사기' })).toBeDisabled();
  });

  it('says when an upgrade is maxed out', async () => {
    seed({
      money: 9_000,
      levels: { ...newGame().levels, pizza: 1 },
      unlocked: ['redBean', 'custard', 'pizza'],
    });
    await openTab('상점');
    const card = screen.getByRole('listitem', { name: '피자 소' });
    expect(within(card).getByText('다 샀어요')).toBeInTheDocument();
    expect(within(card).queryByRole('button')).toBeNull();
  });
});

describe('Records', () => {
  it('shows today, best day and the perfect rate', async () => {
    seed({
      stats: {
        baked: 4,
        perfect: 3,
        sold: 2,
        missed: 1,
        earnedToday: 1_400,
        bestDay: 5_000,
        day: today(),
        reputation: 42,
        streak: 0,
        goal: 2_000,
        goalHit: false,
      },
    });
    await openTab('기록');
    expect(screen.getByLabelText('가게 평판 42점')).toBeInTheDocument();
    expect(screen.getByLabelText('오늘 번 돈 1,400원')).toBeInTheDocument();
    expect(screen.getByLabelText('최고 기록 5,000원')).toBeInTheDocument();
    expect(screen.getByLabelText('딱 좋음 비율 75%')).toBeInTheDocument();
    expect(screen.getByText('구운 붕어빵 4개 · 판 붕어빵 2개 · 놓친 손님 1명')).toBeInTheDocument();
  });

  it('invites a first bake when nothing is baked yet', async () => {
    await openTab('기록');
    expect(screen.getByLabelText('딱 좋음 비율 아직 없어요')).toBeInTheDocument();
  });
});

describe('Settings', () => {
  it('offers sharing the link, and copies it when there is no share sheet', async () => {
    const user = await openTab('설정');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    // @ts-expect-error -- no share sheet on desktop
    delete navigator.share;
    await user.click(screen.getByRole('button', { name: '링크 공유' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('http'));
    expect(await screen.findByText(/링크를 복사했어요/)).toBeInTheDocument();
  });

  it('says how to install when the browser gives no install button', async () => {
    await openTab('설정');
    expect(screen.getByText(/앱 설치|홈 화면에 추가/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '내 폰에 앱 설치' })).toBeNull();
  });

  it('shows a one-tap install once the browser offers it', async () => {
    const user = userEvent.setup();
    render(<App />);
    const prompt = vi.fn().mockResolvedValue(undefined);
    const ev = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt });
    act(() => {
      window.dispatchEvent(ev);
    });
    await user.click(screen.getByRole('button', { name: '설정' }));
    await user.click(screen.getByRole('button', { name: '내 폰에 앱 설치' }));
    expect(prompt).toHaveBeenCalled();
  });

  it('turns sound and vibration off and remembers it', async () => {
    const user = await openTab('설정');
    const sound = screen.getByRole('switch', { name: '효과음' });
    const buzz = screen.getByRole('switch', { name: '진동' });
    expect(sound).toBeChecked();
    await user.click(sound);
    expect(sound).not.toBeChecked();
    expect(buzz).toBeChecked();
    expect(JSON.parse(localStorage.getItem('bungeoppang:settings') ?? '{}')).toEqual({
      sound: false,
      vibrate: true,
      foldToBake: true,
    });
  });
});

describe('on a phone without vibration or a fold (iPhone)', () => {
  it('hides the switches that would do nothing, and says why', async () => {
    const vibrate = navigator.vibrate;
    // @ts-expect-error -- iPhone Safari has no Vibration API
    delete navigator.vibrate;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    await openTab('설정');
    expect(screen.getByRole('switch', { name: '효과음' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: '진동' })).toBeNull();
    expect(screen.queryByRole('switch', { name: '폰을 접어서 굽기' })).toBeNull();
    expect(screen.getByText(/진동을 지원하지 않아요/)).toBeInTheDocument();
    navigator.vibrate = vibrate;
  });
});

describe('home screen app', () => {
  it('works as a home screen app on iPhone too', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const html = readFileSync(resolve(process.cwd(), 'src/index.html'), 'utf8');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style"');
    expect(html).toContain('name="apple-mobile-web-app-title" content="붕어빵"');
  });
});

describe('Achievements', () => {
  it('lists them on the records sheet with how far along each one is', async () => {
    seed({ stats: { ...newGame().stats, sold: 250, bestDay: 5_000 } });
    await openTab('기록');
    const list = screen.getByRole('region', { name: '업적' });
    expect(within(list).getByText('3 / 14')).toBeInTheDocument();
    expect(
      within(list).getByRole('listitem', { name: '단골이 생겼어요: 붕어빵 100개 팔기, 달성' }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('listitem', { name: '줄 서는 가게: 붕어빵 500개 팔기, 250 / 500' }),
    ).toBeInTheDocument();
  });
});

describe('Regulars', () => {
  it('lists the four regulars with their level on the records sheet', async () => {
    seed({ stats: { ...newGame().stats, regulars: [12, 3, 0, 30] } });
    await openTab('기록');
    const list = screen.getByRole('region', { name: '단골 손님' });
    expect(
      within(list).getByRole('listitem', {
        name: '민지: 단골 2단계, 12번 방문, 다음 단계까지 13번',
      }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('listitem', {
        name: '할머니: 아직 손님, 0번 방문, 다음 단계까지 3번',
      }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('listitem', { name: '꼬마 하준: 단골 3단계, 30번 방문, 최고 단계' }),
    ).toBeInTheDocument();
  });

  it('a regular on the line is marked on the ticket', async () => {
    seed({
      stats: { ...newGame().stats, regulars: [0, 0, 11, 0] },
      customers: [
        { id: 1, filling: 'redBean', count: 1, arrivedAt: Date.now(), patienceMs: 90_000, face: 2 },
      ],
    });
    render(<App />);
    expect(screen.getByRole('button', { name: '단골 할머니 · 팥 1개 건네기' })).toBeInTheDocument();
  });
});
