import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FullscreenButton } from './FullscreenButton.tsx';

type Doc = { fullscreenEnabled?: boolean; fullscreenElement?: Element | null };

function fakeFullscreen(enabled: boolean) {
  const doc = document as unknown as Doc;
  let current: Element | null = null;
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: enabled });
  Object.defineProperty(document, 'fullscreenElement', {
    configurable: true,
    get: () => current,
  });
  const change = (el: Element | null) => {
    current = el;
    document.dispatchEvent(new Event('fullscreenchange'));
    return Promise.resolve();
  };
  const request = vi.fn(() => change(document.documentElement));
  const exit = vi.fn(() => change(null));
  document.documentElement.requestFullscreen = request;
  document.exitFullscreen = exit;
  return { doc, request, exit, leaveByKey: () => act(() => void change(null)) };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('FullscreenButton', () => {
  it('fills the screen on tap and turns it off again', async () => {
    const fs = fakeFullscreen(true);
    const user = userEvent.setup();
    render(<FullscreenButton />);
    await user.click(screen.getByRole('button', { name: '전체화면' }));
    expect(fs.request).toHaveBeenCalledOnce();
    const off = await screen.findByRole('button', { name: '전체화면 끄기' });
    await user.click(off);
    expect(fs.exit).toHaveBeenCalledOnce();
    expect(await screen.findByRole('button', { name: '전체화면' })).toBeInTheDocument();
  });

  it('follows the browser when fullscreen ends another way (back key, swipe)', async () => {
    const fs = fakeFullscreen(true);
    const user = userEvent.setup();
    render(<FullscreenButton />);
    await user.click(screen.getByRole('button', { name: '전체화면' }));
    await screen.findByRole('button', { name: '전체화면 끄기' });
    fs.leaveByKey();
    expect(screen.getByRole('button', { name: '전체화면' })).toBeInTheDocument();
  });

  it('hides itself where the browser cannot go fullscreen', () => {
    fakeFullscreen(false);
    render(<FullscreenButton />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('does not crash when the browser refuses', async () => {
    fakeFullscreen(true);
    document.documentElement.requestFullscreen = vi.fn(() => Promise.reject(new Error('no')));
    const user = userEvent.setup();
    render(<FullscreenButton />);
    await user.click(screen.getByRole('button', { name: '전체화면' }));
    expect(screen.getByRole('button', { name: '전체화면' })).toBeInTheDocument();
  });
});
