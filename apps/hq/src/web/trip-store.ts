import { PLACES, parseCourse, type Course, type Place } from '@mingdom/trips';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface Entry {
  id: string;
  kind: 'note' | 'link' | 'place' | 'review' | 'pack' | 'spend';
  /** 'trip', a date (YYYY-MM-DD), or a place id. */
  scope: string;
  title: string;
  body: string;
  url: string;
  time: string;
  /** 1–5, only on reviews. */
  rating?: number;
}

export type NewEntry = Partial<Omit<Entry, 'id'>> & Pick<Entry, 'scope'>;

export interface TripStore {
  /** loading → ready (server saves) or offline (server unreachable: course stays on this phone). */
  status: 'loading' | 'ready' | 'offline';
  entries: Entry[];
  course: Course;
  places: Place[];
  setCourse: (next: Course) => void;
  /** Resolves to an error message, or null when saved. */
  add: (input: NewEntry) => Promise<string | null>;
  update: (
    id: string,
    patch: Partial<Pick<Entry, 'title' | 'body' | 'url' | 'time' | 'rating'>>,
  ) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
}

const OFFLINE = '저장소에 연결하지 못해 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요.';
const customId = (entry: Entry) => `u:${entry.id}`;
const localKey = (tripId: string) => `mingdom.trips.course.${tripId}`;
const isKnownId = (id: string) =>
  id.startsWith('u:') || id.startsWith('pack:') || PLACES.some((p) => p.id === id);

/** A place the user added by hand, shaped like a candidate so cards and courses can reuse it. */
export function entryToPlace(entry: Entry): Place {
  return {
    id: customId(entry),
    name: entry.title,
    ja: entry.title,
    area: 'nagoya',
    category: 'sight',
    blurb: entry.body,
    ...(entry.time ? { hours: entry.time } : {}),
    map: entry.title,
    sources: entry.url ? [{ label: '내 링크', url: entry.url }] : [],
    checked: '',
  };
}

/** The last notes/spending/packing/my places from the server, to read when offline (#382). */
const entriesKey = (tripId: string) => `mingdom.trips.entries.${tripId}`;
/** Set while the course on this phone has changes the server has not got yet (#382). */
const dirtyKey = (tripId: string) => `mingdom.trips.dirty.${tripId}`;

function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode or full storage: works until the tab closes.
  }
}

function readEntries(tripId: string): Entry[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(entriesKey(tripId)) ?? '[]');
    return Array.isArray(list)
      ? (list.filter((e) => e && typeof e === 'object' && typeof e.id === 'string') as Entry[])
      : [];
  } catch {
    return [];
  }
}

function readLocal(tripId: string): Course {
  try {
    return parseCourse(localStorage.getItem(localKey(tripId)), isKnownId);
  } catch {
    return {};
  }
}

async function call(
  tripId: string,
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; data: unknown; error?: string }> {
  try {
    const res = await fetch(`/api/trips/${tripId}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { 'content-type': 'application/json', ...init?.headers },
    });
    const data: unknown = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data };
    const message = (data as { error?: string }).error;
    return {
      ok: false,
      data,
      error: res.status === 401 ? '다시 로그인해 주세요.' : (message ?? OFFLINE),
    };
  } catch {
    return { ok: false, data: null, error: OFFLINE };
  }
}

/** Notes, links, my places (server, D1) and the chosen course (server, with a copy on this phone). */
export function useTripStore(tripId: string): TripStore {
  const [status, setStatus] = useState<TripStore['status']>('loading');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [course, setCourseState] = useState<Course>(() => readLocal(tripId));
  const live = useRef(status);
  live.current = status;

  const saveLocal = (next: Course) => {
    try {
      localStorage.setItem(localKey(tripId), JSON.stringify(next));
    } catch {
      // Private mode or full storage: the course still works until the tab closes.
    }
  };

  // Sends the course; if that fails, remembers to send it on the next connection (#382).
  const pushCourse = (next: Course) => {
    store(dirtyKey(tripId), '1');
    void call(tripId, '/course', { method: 'PUT', body: JSON.stringify({ course: next }) }).then(
      (res) => {
        if (res.ok) store(dirtyKey(tripId), null);
      },
    );
  };

  // Back online (a subway exit, hotel Wi-Fi): load again by itself.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const again = () => setAttempt((n) => n + 1);
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, []);

  useEffect(() => {
    let stale = false;
    void call(tripId, '').then((res) => {
      if (stale) return;
      if (!res.ok) {
        // Offline: show what this phone kept from last time.
        setEntries((now) => (now.length ? now : readEntries(tripId)));
        return setStatus('offline');
      }
      const body = res.data as { entries?: Entry[]; course?: Course };
      setEntries(body.entries ?? []);
      store(entriesKey(tripId), JSON.stringify(body.entries ?? []));
      const remote = body.course ?? {};
      if (localStorage.getItem(dirtyKey(tripId))) {
        // Changed while offline: this phone's course is the newer one, send it up.
        pushCourse(readLocal(tripId));
      } else if (Object.keys(remote).length) {
        setCourseState(remote);
        saveLocal(remote);
      } else {
        // First visit after the server arrived: move the course kept on this phone up.
        const local = readLocal(tripId);
        if (Object.keys(local).length)
          void call(tripId, '/course', { method: 'PUT', body: JSON.stringify({ course: local }) });
      }
      setStatus('ready');
    });
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId, attempt]);

  const setCourse = useCallback(
    (next: Course) => {
      setCourseState(next);
      saveLocal(next);
      if (live.current === 'offline') store(dirtyKey(tripId), '1');
      else pushCourse(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tripId],
  );

  const add = useCallback(
    async (input: NewEntry) => {
      const res = await call(tripId, '/entries', { method: 'POST', body: JSON.stringify(input) });
      if (!res.ok) return res.error ?? OFFLINE;
      setEntries((list) => [...list, res.data as Entry]);
      return null;
    },
    [tripId],
  );

  const update = useCallback(
    async (
      id: string,
      patch: Partial<Pick<Entry, 'title' | 'body' | 'url' | 'time' | 'rating'>>,
    ) => {
      const res = await call(tripId, `/entries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) return res.error ?? OFFLINE;
      setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
      return null;
    },
    [tripId],
  );

  const remove = useCallback(
    async (id: string) => {
      const res = await call(tripId, `/entries/${id}`, { method: 'DELETE' });
      if (!res.ok) return res.error ?? OFFLINE;
      setEntries((list) => list.filter((e) => e.id !== id));
      // A deleted place of mine must also leave the course.
      setCourseState((c) => {
        const gone = `u:${id}`;
        if (!Object.values(c).some((ids) => ids.includes(gone))) return c;
        const next = Object.fromEntries(
          Object.entries(c)
            .map(([d, ids]) => [d, ids.filter((x) => x !== gone)] as const)
            .filter(([, ids]) => ids.length),
        );
        saveLocal(next);
        pushCourse(next);
        return next;
      });
      return null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tripId],
  );

  const places = useMemo(
    () => [...PLACES, ...entries.filter((e) => e.kind === 'place').map(entryToPlace)],
    [entries],
  );

  return { status, entries, course, places, setCourse, add, update, remove };
}
