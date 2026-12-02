import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';

afterEach(cleanup);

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
