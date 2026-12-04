import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { FOLDABLE_KEY } from './useDevice.ts';

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari';

const phone = ({ width, model }: { width: number; model?: string }) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ANDROID);
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 });
  Object.defineProperty(navigator, 'userAgentData', {
    configurable: true,
    value: model ? { getHighEntropyValues: async () => ({ model }) } : undefined,
  });
};
const settle = () => act(() => new Promise((r) => setTimeout(r, 50)));

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 0 });
  Object.defineProperty(navigator, 'userAgentData', { configurable: true, value: undefined });
});

describe('how to bake: fold or buttons', () => {
  it('a Galaxy Z Fold started folded is recognised by its model: the folded cover view', async () => {
    phone({ width: 412, model: 'SM-F966N' });
    render(<App />);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    expect(screen.getByText(/폰을 펴서/)).toBeInTheDocument();
    expect(localStorage.getItem(FOLDABLE_KEY)).toBe('1');
  });

  it('an ordinary Android phone is asked once; buttons mode is remembered', async () => {
    phone({ width: 412, model: 'SM-S928N' });
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await settle();
    const ask = screen.getByRole('dialog', { name: '어떻게 구울까요?' });
    expect(ask).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /버튼으로 굽기/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: '뚜껑 닫기' })).toBeInTheDocument();
    unmount();
    render(<App />);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('choosing fold on the cover screen goes straight to the folded view', async () => {
    phone({ width: 412 });
    const user = userEvent.setup();
    render(<App />);
    await settle();
    await user.click(screen.getByRole('button', { name: /폰을 접어서 굽기/ }));
    expect(screen.queryByRole('button', { name: /뚜껑/ })).toBeNull();
    expect(screen.getByText(/폰을 펴서/)).toBeInTheDocument();
  });

  it('an iPhone is never asked and bakes with the buttons', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
    );
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 });
    render(<App />);
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: '뚜껑 닫기' })).toBeInTheDocument();
  });

  it('a phone that chose buttons can still switch to folding in the settings', async () => {
    phone({ width: 412 });
    localStorage.setItem(FOLDABLE_KEY, '0');
    const user = userEvent.setup();
    render(<App />);
    await settle();
    await user.click(screen.getByRole('button', { name: '설정' }));
    const mode = screen.getByRole('switch', { name: '폰을 접어서 굽기' });
    expect(mode).not.toBeChecked();
    await user.click(mode);
    expect(mode).toBeChecked();
    expect(localStorage.getItem(FOLDABLE_KEY)).toBe('1');
  });
});
