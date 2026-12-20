import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import { POUR_FULL_MS } from './game/pour.ts';
import { dragThrough, dragTo, stubPointing } from './test-drag.ts';

let now = 1_000_000;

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

const fold = async (width: number) => {
  await act(async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
    window.dispatchEvent(new Event('resize'));
    await new Promise((r) => requestAnimationFrame(r));
  });
};

const wait = (ms: number) => {
  now += ms;
};
const kettle = () => screen.getByRole('button', { name: /반죽 주전자/ });
const bowl = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name} \\(`) });
/** Holds the kettle over cavity n (POUR_FULL_MS fills one layer just right). */
const pourIn = (n: number, ms = POUR_FULL_MS) => dragTo(kettle(), slot(n), ms, wait);
const fillIn = (n: number, name = '팥') => dragTo(bowl(name), slot(n));
/** Batter, red bean, batter on top: ready to bake. */
const prepare = async (n: number) => {
  await pourIn(n);
  await fillIn(n);
  await pourIn(n);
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
  it('drag the kettle to pour, a spoon of filling, then the kettle again to cover', async () => {
    render(<App />);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 비어 있음');
    await pourIn(1);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 반죽');
    await fillIn(1);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 팥 소');
    await pourIn(1);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 덮음 (팥)');
  });

  it('a quick tap on the kettle never leaves it stuck to the finger', async () => {
    const { container } = render(<App />);
    act(() => {
      fireEvent.pointerDown(kettle(), { pointerId: 1, clientX: 5, clientY: 5 });
      fireEvent.pointerUp(window, { pointerId: 1, clientX: 5, clientY: 5 });
    });
    expect(container.querySelector('.ghost')).toBeNull();
  });

  it('sweeping the kettle past a cavity on the way to another pours nothing there (#665)', async () => {
    render(<App />);
    await dragThrough(
      kettle(),
      [
        [slot(3), 80],
        [slot(1), POUR_FULL_MS],
      ],
      wait,
    );
    expect(slot(3)).toHaveAccessibleName('3번 칸: 비어 있음');
    expect(slot(1)).toHaveAccessibleName('1번 칸: 반죽');
    expect(screen.getByLabelText('가진 돈 2,900원')).toBeInTheDocument();
  });

  it('a slow sweep across a cavity pours nothing either: batter flows only once the kettle rests', async () => {
    render(<App />);
    await dragThrough(
      kettle(),
      [
        [slot(3), 60, 100, 400],
        [slot(3), 60, 100, 360],
        [slot(3), 60, 100, 320],
        [slot(3), 60, 100, 280],
        [slot(1), 60, 100, 200],
        [slot(1), POUR_FULL_MS, 102, 198],
      ],
      wait,
    );
    expect(slot(3)).toHaveAccessibleName('3번 칸: 비어 있음');
    expect(slot(1)).toHaveAccessibleName('1번 칸: 반죽');
    expect(screen.getByLabelText('가진 돈 2,900원')).toBeInTheDocument();
  });

  it('pouring too long spills over and the bread comes out with a crispy edge', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 412 });
    render(<App />);
    await pourIn(1, 250);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 반죽 (조금)');
    await pourIn(1, 700);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 반죽 (넘침)');
    await fillIn(1);
    await pourIn(1);
    await user.click(screen.getByRole('button', { name: '뚜껑 닫기' }));
    now += 9_000;
    await user.click(screen.getByRole('button', { name: '뚜껑 열기' }));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 테두리 바삭 딱 좋음 팥 붕어빵 꺼내기');
  });

  it('a spoon of filling needs batter first, and tapping a cavity says how to fill it', async () => {
    render(<App />);
    await fillIn(1);
    expect(slot(1)).toHaveAccessibleName('1번 칸: 비어 있음');
    expect(screen.getByRole('alert')).toHaveTextContent('먼저 주전자로 반죽을 부어요');
    await userEvent.setup().click(slot(2));
    expect(screen.getByRole('alert')).toHaveTextContent('주전자를 끌어와서 부어요');
    expect(screen.queryByRole('button', { name: '한 번에 채우기' })).toBeNull();
  });

  it('on a phone that cannot fold, the lid button bakes: 30 seconds is perfect', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 412 });
    const user = userEvent.setup();
    render(<App />);
    await prepare(1);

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
    await prepare(1);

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
    // Burnt black, but it still comes out to the rack: only the baker throws it away (#156).
    expect(slot(1)).toHaveAccessibleName('1번 칸: 새까맣게 탄 팥 붕어빵 꺼내기');
    await user.click(slot(1));
    expect(slot(1)).toHaveAccessibleName('1번 칸: 비어 있음');
    const tray = screen.getByRole('region', { name: '진열대' });
    expect(within(tray).getByRole('button', { name: '새까맣게 탄 팥 붕어빵' })).toBeInTheDocument();
  });

  it('fold mode: no lid buttons at all; the cover screen shows the timer', async () => {
    const user = userEvent.setup();
    render(<App />);
    await prepare(1);
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    // #562: the hint sits inside the mold, under the message, not across the frame edge.
    const plate = screen.getByRole('region', { name: '붕어빵 틀' });
    expect(within(plate).getByText('폰을 접으면 뚜껑이 닫혀요')).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: '설정' }));
    const mode = screen.getByRole('switch', { name: '폰을 접어서 굽기' });
    expect(mode).toBeChecked();
    await user.click(mode);
    await user.keyboard('{Escape}');
    await prepare(1);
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
    render(<App />);
    await pourIn(1);
    await fillIn(1);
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

  it('remembers the game after a reload', async () => {
    const { unmount } = render(<App />);
    await pourIn(2);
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
      save({ ...newGame(), money: -2_850, tray: [{ id: 1, filling: 'redBean', doneness: 'raw' }] }),
    );
    render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('빚이 한도에 찼어요');
  });

  it('a neighbour lends money when nothing is left to bake or sell', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    localStorage.setItem(SAVE_KEY, save({ ...newGame(), money: -3_000 }));
    render(<App />);
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByLabelText('가진 돈 -2,000원 (빚)')).toBeInTheDocument();
    vi.useRealTimers();
  });
});
