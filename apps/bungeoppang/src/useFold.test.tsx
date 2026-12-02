import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useFold } from './useFold.ts';

const setWidth = (w: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
};

afterEach(() => setWidth(1024));

describe('useFold', () => {
  it('closes when the window shrinks to the cover screen and opens when it grows back', async () => {
    setWidth(884);
    const { result } = renderHook(() => useFold());
    expect(result.current[0].canDetect).toBe(true);

    await act(async () => {
      setWidth(412);
      window.dispatchEvent(new Event('resize'));
      await new Promise((r) => requestAnimationFrame(r));
    });
    expect(result.current[0].closed).toBe(true);

    await act(async () => {
      setWidth(884);
      window.dispatchEvent(new Event('resize'));
      await new Promise((r) => requestAnimationFrame(r));
    });
    expect(result.current[0].closed).toBe(false);
  });

  it('lets the lid button close and open', () => {
    setWidth(400);
    const { result } = renderHook(() => useFold());
    act(() => result.current[1]({ type: 'manual', closed: true }));
    expect(result.current[0].closed).toBe(true);
  });
});
