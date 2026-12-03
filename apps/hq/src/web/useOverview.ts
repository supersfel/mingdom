import { useCallback, useEffect, useRef, useState } from 'react';
import type { Overview } from '../shared/types.ts';
import { checkForUpdate } from './update.ts';

const AUTO_REFRESH_MS = 60_000;

export interface OverviewState {
  data: Overview | null;
  error: boolean;
  /** The deployed dashboard needs a GitHub login first. */
  needsLogin: boolean;
  loading: boolean;
  refresh: () => void;
}

export function useOverview(): OverviewState {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    // Pull-to-refresh / the refresh button also picks up a newly deployed version.
    void checkForUpdate();
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setLoading(true);

    fetch('/api/overview', { signal: ctrl.signal })
      .then(async (res) => {
        if (res.status === 401) {
          setNeedsLogin(true);
          setData(null);
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        setData((await res.json()) as Overview);
        setNeedsLogin(false);
        setError(false);
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(true);
      })
      .finally(() => {
        if (controller.current === ctrl) setLoading(false);
      });
  }, []);

  useEffect(() => {
    refresh();
    // Refresh in the background, but only while the page is actually visible.
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, AUTO_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      controller.current?.abort();
    };
  }, [refresh]);

  return { data, error, needsLogin, loading, refresh };
}
