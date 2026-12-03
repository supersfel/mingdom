import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { FOLDABLE_KEY } from './useDevice.ts';
import { useFold } from './useFold.ts';

const setWidth = (w: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
};

afterEach(() => {
  setWidth(1024);
  localStorage.clear();
});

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
    await act(() => new Promise((r) => setTimeout(r, 600)));
    expect(result.current[0].closed).toBe(false);
  });

  it('remembers a foldable phone, so starting folded is already the shut lid', () => {
    localStorage.setItem(FOLDABLE_KEY, '1');
    setWidth(412);
    const { result } = renderHook(() => useFold());
    expect(result.current[0]).toMatchObject({ canDetect: true, wide: false, closed: true });
  });

  it('lets the lid button close and open', () => {
    setWidth(400);
    const { result } = renderHook(() => useFold());
    act(() => result.current[1]({ type: 'manual', closed: true }));
    expect(result.current[0].closed).toBe(true);
  });
});

describe('useFold on a real foldable (events arrive in odd orders)', () => {
  const posture = Object.assign(new EventTarget(), { type: 'continuous' });
  const setPosture = (type: 'folded' | 'continuous') => {
    posture.type = type;
    posture.dispatchEvent(new Event('change'));
  };
  const resizeTo = async (w: number) => {
    setWidth(w);
    window.dispatchEvent(new Event('resize'));
    await new Promise((r) => requestAnimationFrame(r));
  };
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  /** Every `closed` value the hook handed out, in order. */
  function track() {
    const seen: boolean[] = [];
    const hook = renderHook(() => {
      const r = useFold();
      if (seen.at(-1) !== r[0].closed) seen.push(r[0].closed);
      return r;
    });
    return { ...hook, seen };
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'devicePosture');
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('half-folding then shutting to the cover screen never opens the lid on the way', async () => {
    Object.defineProperty(navigator, 'devicePosture', { configurable: true, value: posture });
    setWidth(884);
    const { seen } = track();
    await act(async () => {
      setPosture('folded'); // book posture while closing
      await wait(30);
      setPosture('continuous'); // fully shut: the cover screen also reports continuous
      await wait(50);
      await resizeTo(412); // the size change comes a moment later
      await wait(600);
    });
    expect(seen).toEqual([false, true]);
  });

  it('screen-off then on in the cover screen stays closed even if the size event is late', async () => {
    setWidth(884);
    const { result, seen } = track();
    act(() => result.current[1]({ type: 'arm', armed: true }));
    await act(async () => {
      setHidden(true);
    });
    expect(result.current[0].closed).toBe(true);
    await act(async () => {
      setHidden(false); // still "wide" as far as the page knows
    });
    await act(() => wait(50));
    await act(() => resizeTo(412));
    await act(() => wait(600));
    expect(seen).toEqual([false, true]);
  });

  it('unfolding opens the lid once the wide screen has settled', async () => {
    setWidth(884);
    const { result } = track();
    await act(() => resizeTo(412));
    expect(result.current[0].closed).toBe(true);
    await act(() => resizeTo(884));
    expect(result.current[0].closed).toBe(true); // not yet: wait for the screen to settle
    await act(() => wait(600));
    expect(result.current[0].closed).toBe(false);
  });

  it('the lid button opens right away', () => {
    setWidth(884);
    const { result } = track();
    act(() => result.current[1]({ type: 'manual', closed: true }));
    expect(result.current[0].closed).toBe(true);
    act(() => result.current[1]({ type: 'manual', closed: false }));
    expect(result.current[0].closed).toBe(false);
  });
});

describe('useFold timing', () => {
  it('remembers when the phone was really unfolded, not when the lid finally opened', async () => {
    setWidth(884);
    const { result } = renderHook(() => useFold());
    await act(async () => {
      setWidth(412);
      window.dispatchEvent(new Event('resize'));
      await new Promise((r) => requestAnimationFrame(r));
    });
    const before = Date.now();
    await act(async () => {
      setWidth(884);
      window.dispatchEvent(new Event('resize'));
      await new Promise((r) => requestAnimationFrame(r));
    });
    const unfolded = Date.now();
    await act(() => new Promise((r) => setTimeout(r, 600)));
    expect(result.current[0].closed).toBe(false);
    expect(result.current[0].openedAt).toBeGreaterThanOrEqual(before);
    expect(result.current[0].openedAt).toBeLessThanOrEqual(unfolded + 50);
  });
});
