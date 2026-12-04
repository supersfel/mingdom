import type { UserEvent } from '@testing-library/user-event';
import { screen } from '@testing-library/react';

/** Taps the customer's ticket: the best matching breads go over right away. */
export async function serveWithBag(user: UserEvent, ticketName: string) {
  await user.click(screen.getByRole('button', { name: ticketName }));
}
