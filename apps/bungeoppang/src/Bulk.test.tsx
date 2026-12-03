import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import { save, SAVE_KEY } from './game/save.ts';
import { newGame } from './game/state.ts';
import { serveWithBag } from './test-bag.ts';
import { stubPointing } from './test-drag.ts';

const now = 1_000_000;

beforeEach(() => {
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 940 });
  stubPointing();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('a big order', () => {
  it('has its own ticket, and says what the bonus was', async () => {
    localStorage.setItem(
      SAVE_KEY,
      save({
        ...newGame(),
        tray: Array.from({ length: 6 }, (_, i) => ({
          id: 100 + i,
          filling: 'redBean' as const,
          doneness: 'perfect' as const,
        })),
        customers: [
          {
            id: 9,
            filling: 'redBean',
            count: 6,
            arrivedAt: now,
            patienceMs: 150_000,
            face: 0,
            bulk: true,
          },
        ],
      }),
    );
    render(<App />);
    const ticket = screen.getByRole('button', { name: '단체 주문 · 팥 6개 건네기' });
    expect(ticket).toHaveClass('ticket--bulk');
    expect(ticket).toHaveTextContent('단체 주문');
    await serveWithBag(userEvent.setup(), '단체 주문 · 팥 6개 건네기');
    expect(screen.getByText(/단체 보너스 900원 · 평판 \+5/)).toBeInTheDocument();
  });
});
