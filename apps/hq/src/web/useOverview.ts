import { useCallback, useEffect, useRef, useState } from 'react';
import type { Overview } from '../shared/types.ts';
import { checkForUpdate } from './update.ts';

// Short, so work Claude just started or finished shows up within ~30s (with the 10s server cache).
const AUTO_REFRESH_MS = 20_000;
/** After a failed load, try again by itself (a phone waking up often has no network for a moment). */
const RETRY_MS = [3_000, 10_000, 30_000];

/** The last overview, so the app opens offline (on the road, the trip is one tap away) (#386). */
const KEPT = 'mingdom.hq.overview';

function readKept(): Overview | null {
  try {
    const o = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Partial<Overview> | null;
    return o &&
      typeof o.fetchedAt === 'string' &&
      Array.isArray(o.issues) &&
      Array.isArray(o.projects)
      ? (o as Overview)
      : null;
  } catch {
    return null;
  }
}

function keep(o: Overview | null) {
  try {
    if (o) localStorage.setItem(KEPT, JSON.stringify(o));
    else localStorage.removeItem(KEPT);
  } catch {
    // Full or private storage: just no offline copy.
  }
}

export interface OverviewState {
  data: Overview | null;
  error: boolean;
  /** Short reason for the last failure, shown small on the error screen (e.g. "서버 응답 502"). */
  errorReason: string;
  /** The deployed dashboard needs a GitHub login first. */
  needsLogin: boolean;
  loading: boolean;
  refresh: () => void;
}

export function useOverview(): OverviewState {
  const [data, setData] = useState<Overview | null>(readKept);
  const [error, setError] = useState(false);
  const [errorReason, setErrorReason] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);
  const retry = useRef<{ timer?: ReturnType<typeof setTimeout>; count: number }>({ count: 0 });

  const refresh = useCallback(() => {
    // Pull-to-refresh / the refresh button also picks up a newly deployed version.
    void checkForUpdate();
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    clearTimeout(retry.current.timer);
    setLoading(true);

    fetch('/api/overview', { signal: ctrl.signal })
      .then(async (res) => {
        if (res.status === 401) {
          setNeedsLogin(true);
          setData(null);
          keep(null);
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
          const detail = typeof body?.error === 'string' ? ` · ${body.error.slice(0, 80)}` : '';
          throw new Error(`서버 응답 ${res.status}${detail}`);
        }
        const next = (await res.json()) as Overview;
        setData(next);
        keep(next);
        setNeedsLogin(false);
        setError(false);
        retry.current.count = 0;
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError(true);
        setErrorReason(
          e instanceof Error && e.message.startsWith('서버 응답')
            ? e.message
            : `연결 실패 (${e instanceof Error ? e.name : 'unknown'})`,
        );
        const wait = RETRY_MS[retry.current.count];
        if (wait !== undefined) {
          retry.current.count += 1;
          retry.current.timer = setTimeout(refresh, wait);
        }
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
    // Connection back (wifi reconnected, out of the subway): load again right away.
    const onOnline = () => {
      retry.current.count = 0;
      refresh();
    };
    window.addEventListener('online', onOnline);
    const pending = retry.current;
    return () => {
      clearInterval(timer);
      clearTimeout(pending.timer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      controller.current?.abort();
    };
  }, [refresh]);

  return { data, error, errorReason, needsLogin, loading, refresh };
}
