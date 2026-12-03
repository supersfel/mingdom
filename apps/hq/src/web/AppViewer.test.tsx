// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppViewer, vibrateFromApp } from './AppViewer.tsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

const app = { name: '붕어빵 가게', url: 'https://bungeoppang.example.dev' };

describe('AppViewer (apps open inside mingdom, not in a browser tab)', () => {
  it('shows the app full screen in a frame, with a small close button', async () => {
    const onClose = vi.fn();
    render(<AppViewer app={app} onClose={onClose} />);
    const view = screen.getByRole('dialog', { name: '붕어빵 가게' });
    const frame = view.querySelector('iframe');
    expect(frame).toHaveAttribute('src', 'https://bungeoppang.example.dev');
    expect(frame).toHaveAttribute('title', '붕어빵 가게');
    expect(frame?.getAttribute('allow')).toContain('fullscreen');
    // The app may not navigate mingdom itself away.
    expect(frame?.getAttribute('sandbox')).not.toContain('allow-top-navigation');
    await userEvent.click(screen.getByRole('button', { name: 'mingdom으로 돌아가기' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('closes with the phone back button', () => {
    const onClose = vi.fn();
    render(<AppViewer app={app} onClose={onClose} />);
    act(() => {
      window.history.back();
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('vibrateFromApp (apps in a frame cannot buzz, so mingdom does it for them)', () => {
  const allowed = ['https://bungeoppang.example.dev'];
  const msg = (origin: string, data: unknown) => new MessageEvent('message', { origin, data });

  it('buzzes for a known app with a sane pattern', () => {
    const vibrate = vi.fn(() => true);
    vibrateFromApp(
      msg(allowed[0] ?? '', { type: 'mingdom:vibrate', pattern: [30, 60] }),
      allowed,
      vibrate,
    );
    expect(vibrate).toHaveBeenCalledWith([30, 60]);
  });

  it('ignores other sites, other messages and silly patterns', () => {
    const vibrate = vi.fn(() => true);
    vibrateFromApp(
      msg('https://evil.example', { type: 'mingdom:vibrate', pattern: [30] }),
      allowed,
      vibrate,
    );
    vibrateFromApp(msg(allowed[0] ?? '', { type: 'hello' }), allowed, vibrate);
    vibrateFromApp(
      msg(allowed[0] ?? '', { type: 'mingdom:vibrate', pattern: 'x' }),
      allowed,
      vibrate,
    );
    expect(vibrate).not.toHaveBeenCalled();
    vibrateFromApp(
      msg(allowed[0] ?? '', {
        type: 'mingdom:vibrate',
        pattern: [99_999, -5, 20, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      }),
      allowed,
      vibrate,
    );
    expect(vibrate).toHaveBeenCalledWith([1_000, 0, 20, 1, 1, 1, 1, 1, 1, 1]);
  });
});

describe('AppViewer and the page behind it', () => {
  it('stops the dashboard from scrolling while an app is open', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<AppViewer app={app} onClose={() => {}} />);
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
  });
});
