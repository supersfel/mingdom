import { expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

/** Waits until the bag has folded shut and gone to the customer. */
export const bagGone = () =>
  waitFor(() => expect(screen.queryByRole('dialog', { name: /봉투/ })).toBeNull(), {
    timeout: 3000,
  });

/** Taps the customer's ticket, lets the baker fill the bag, and waits for the hand-over. */
export async function serveWithBag(user: UserEvent, ticketName: string) {
  await user.click(screen.getByRole('button', { name: ticketName }));
  await user.click(screen.getByRole('button', { name: '알아서 담기' }));
  await bagGone();
}
