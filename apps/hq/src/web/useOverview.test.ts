// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useOverview } from './useOverview.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useOverview', () => {
  it('checks GitHub again every 20 seconds while on screen, so new work shows up fast', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(async (_url: string) => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    renderHook(() => useOverview());
    const overviewCalls = () =>
      fetchMock.mock.calls.filter(([url]) => String(url) === '/api/overview').length;
    expect(overviewCalls()).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(overviewCalls()).toBe(2);
  });
});
