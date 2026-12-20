import { act, fireEvent } from '@testing-library/react';

let under: Element | null = null;

/** jsdom has no layout: the cavity "under the finger" is whatever the test points at. */
export function stubPointing() {
  document.elementFromPoint = () => under;
}

/**
 * Drags `tool` onto `target`, holds it there for `holdMs` (moving the mocked clock with `wait`),
 * then lets go.
 */
export async function dragTo(
  tool: Element,
  target: Element | null,
  holdMs = 0,
  wait: (ms: number) => void = () => {},
) {
  await act(async () => {
    fireEvent.pointerDown(tool, { pointerId: 1, clientX: 5, clientY: 5 });
  });
  under = target;
  await act(async () => {
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 10, clientY: 10 });
  });
  wait(holdMs);
  await act(async () => {
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 10, clientY: 10 });
  });
  under = null;
}

/**
 * Drags `tool` over several targets in turn, resting `ms` on each (moving the mocked clock with
 * `wait`), then lets go over the last one.
 */
export async function dragThrough(
  tool: Element,
  stops: [target: Element | null, ms: number, x?: number, y?: number][],
  wait: (ms: number) => void = () => {},
) {
  await act(async () => {
    fireEvent.pointerDown(tool, { pointerId: 1, clientX: 5, clientY: 5 });
  });
  let at = { clientX: 10, clientY: 10 };
  for (const [target, ms, x = 10, y = 10] of stops) {
    under = target;
    at = { clientX: x, clientY: y };
    await act(async () => {
      fireEvent.pointerMove(window, { pointerId: 1, ...at });
    });
    wait(ms);
  }
  await act(async () => {
    fireEvent.pointerUp(window, { pointerId: 1, ...at });
  });
  under = null;
}
