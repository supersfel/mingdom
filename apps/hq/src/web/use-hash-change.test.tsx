// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useHashChange } from './use-hash-change.ts';

const go = (hash: string) => {
  window.history.replaceState(null, '', `/${hash}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};
afterEach(() => window.history.replaceState(null, '', '/'));

function Listener({ follow }: { follow: () => void }) {
  useHashChange(follow);
  return null;
}
function GoWhileMounting({ hash }: { hash: string }) {
  useLayoutEffect(() => go(hash), [hash]);
  return null;
}

it('follows a change that came between the first paint and listening (#723)', () => {
  const follow = vi.fn();
  render(
    <>
      <GoWhileMounting hash="#projects/travel" />
      <Listener follow={follow} />
    </>,
  );
  expect(follow).toHaveBeenCalledTimes(1);
});

it('stays quiet when nothing changed, follows later changes, and stops on unmount', () => {
  const follow = vi.fn();
  const { rerender, unmount } = render(<Listener follow={() => {}} />);
  rerender(<Listener follow={follow} />); // always the latest callback
  expect(follow).not.toHaveBeenCalled();
  go('#tasks');
  expect(follow).toHaveBeenCalledTimes(1);
  unmount();
  go('#prs');
  expect(follow).toHaveBeenCalledTimes(1);
});
