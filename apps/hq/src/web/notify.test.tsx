// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { domAnimation, LazyMotion } from 'motion/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotifyButton } from './notify.tsx';
import type { PushEnv } from './push.ts';

function fakeEnv(permission: NotificationPermission = 'default', supported = true): PushEnv {
  let sub: { endpoint: string; toJSON(): unknown; unsubscribe(): Promise<boolean> } | null = null;
  return {
    permission: () => permission,
    requestPermission: async () => (permission === 'denied' ? 'denied' : 'granted'),
    pushManager: async () =>
      supported
        ? {
            getSubscription: async () => sub,
            subscribe: async () =>
              (sub = {
                endpoint: 'https://fcm.googleapis.com/x',
                toJSON: () => ({}),
                unsubscribe: async () => ((sub = null), true),
              }),
          }
        : null,
    fetchImpl: vi.fn(async (url: string) =>
      url === '/api/push/key'
        ? Response.json({ publicKey: 'AQID' })
        : new Response(null, { status: 204 }),
    ) as never,
  };
}

afterEach(cleanup);

const show = (env: PushEnv) =>
  render(
    <LazyMotion features={domAnimation}>
      <NotifyButton env={env} />
    </LazyMotion>,
  );

describe('NotifyButton', () => {
  it('turns notifications on and off with one tap each, and says so', async () => {
    show(fakeEnv());
    await userEvent.click(await screen.findByRole('button', { name: '알림 켜기' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/알림을 켰어요/);
    await userEvent.click(screen.getByRole('button', { name: '알림 끄기' }));
    expect(await screen.findByText(/알림을 껐어요/)).toBeTruthy();
  });

  it('tells how to fix a blocked permission', async () => {
    show(fakeEnv('denied'));
    await userEvent.click(await screen.findByRole('button', { name: '알림 켜기' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/폰 설정/);
  });

  it('is hidden where the browser cannot push', async () => {
    show(fakeEnv('default', false));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole('button')).toBeNull();
  });
});
