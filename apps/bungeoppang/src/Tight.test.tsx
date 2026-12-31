import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CustomerLine } from './Customers.tsx';
import { MoneyBadge } from './Money.tsx';
import type { Order } from './game/types.ts';

afterEach(cleanup);

const order = (patch: Partial<Order>): Order => ({
  id: 1,
  filling: 'sweetPotato',
  count: 2,
  arrivedAt: 0,
  patienceMs: 60_000,
  face: 1,
  ...patch,
});

describe('things that share a tight space (#1135)', () => {
  it('sets a million or more in smaller type so the amount stays on one line', () => {
    const { container, rerender } = render(<MoneyBadge money={999_999} />);
    expect(container.querySelector('.money--long')).toBeNull();
    rerender(<MoneyBadge money={1_000_000} />);
    expect(container.querySelector('.money--long')).not.toBeNull();
  });

  it('marks an order that carries a tag, so its name makes room for it', () => {
    const line = (o: Order) => (
      <CustomerLine customers={[o]} now={0} onServe={vi.fn()} regulars={[]} />
    );
    const { rerender } = render(line(order({})));
    const ticket = () => screen.getByRole('button', { name: /고구마 2개/ });
    expect(ticket().classList.contains('ticket--tagged')).toBe(false);
    rerender(line(order({ bulk: true })));
    expect(ticket().classList.contains('ticket--tagged')).toBe(true);
    rerender(line(order({ edge: 'with' })));
    expect(ticket().classList.contains('ticket--tagged')).toBe(true);
  });
});
