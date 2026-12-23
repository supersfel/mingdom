import { PLACES, mergeCourse, parseCourse, type Course, type Place } from '@mingdom/trips';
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
  /** When it was written (server time, ISO). Missing while waiting offline. */
  created_at?: string;
  /** 1–5, only on reviews. */
  rating?: number;
  /** Written offline, waiting on this phone to be sent (#384). */
  pending?: boolean;
  /** The server refused it: why. Kept on this phone until sent or removed, never dropped (#475). */
  failed?: string;
}

export type NewEntry = Partial<Omit<Entry, 'id'>> & Pick<Entry, 'scope'>;

/** A fresh entry id, or undefined where the phone cannot make one (old browser, plain http). */
const newId = (): string | undefined =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : undefined;

export interface TripStore {
  /** Which trip (for keys kept on this phone, e.g. drafts). */
  id: string;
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
  /** Sends one entry kept on this phone again. Resolves to an error or null. */
  retry: (id: string) => Promise<string | null>;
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

/**
 * The course as this phone last agreed it with the server, and that version (#483). A save is sent
 * on top of that version; if another screen saved in between, only what this phone changed since
 * is laid over the newer course.
 */
const syncedKey = (tripId: string) => `mingdom.trips.synced.${tripId}`;
interface Synced {
  version?: string;
  course: Course;
}
function readSynced(tripId: string): Synced {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(syncedKey(tripId)) ?? 'null');
    if (v && typeof v === 'object' && 'course' in v) {
      const { version, course } = v as { version?: unknown; course?: unknown };
      return {
        ...(typeof version === 'string' ? { version } : {}),
        course: parseCourse(JSON.stringify(course ?? {}), () => true),
      };
    }
  } catch {
    // Unreadable: start without a version (saved as before, over whatever is there).
  }
  return { course: {} };
}

/** Entries written offline, sent in order on the next connection (#384). */
const queueKey = (tripId: string) => `mingdom.trips.queue.${tripId}`;
interface Queued {
  id: string;
  input: NewEntry;
  failed?: string;
}
function readQueue(tripId: string): Queued[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(queueKey(tripId)) ?? '[]');
    return Array.isArray(list)
      ? (list.filter(
          (q) => q && typeof q.id === 'string' && q.input && typeof q.input === 'object',
        ) as Queued[])
      : [];
  } catch {
    return [];
  }
}
const writeQueue = (tripId: string, queue: Queued[]) =>
  store(queueKey(tripId), queue.length ? JSON.stringify(queue) : null);
const pendingEntry = ({ id, input, failed }: Queued): Entry => ({
  kind: 'note',
  title: '',
  body: '',
  url: '',
  time: '',
  ...input,
  id,
  pending: true,
  ...(failed ? { failed } : {}),
});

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

const keepEntries = (tripId: string, list: Entry[]) =>
  store(entriesKey(tripId), JSON.stringify(list.filter((e) => !e.pending)));
/** The list with this entry in it once (a reload may already have brought it). */
const withEntry = (list: Entry[], entry: Entry) =>
  list.some((e) => e.id === entry.id)
    ? list.map((e) => (e.id === entry.id ? entry : e))
    : [...list, entry];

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

  /** Changes the list on screen, and the copy read when the app opens offline (#382, #745). */
  const showEntries = useCallback(
    (change: (list: Entry[]) => Entry[]) =>
      setEntries((list) => {
        const next = change(list);
        // Before the first load the list is not whole yet; that load writes the copy.
        if (live.current !== 'loading') keepEntries(tripId, next);
        return next;
      }),
    [tripId],
  );

  // Counts what reached the server, so a list asked for before that is not shown over it (#745).
  const changes = useRef(0);
  // Waiting entries on their way (one request each), and the server id each one got.
  const flights = useRef(new Map<string, ReturnType<typeof call>>());
  const sentAs = useRef(new Map<string, string>());

  /** Sends one waiting entry and takes only that one off the queue: others may join meanwhile. */
  const sendQueued = useCallback(
    (q: Queued) => {
      const going = flights.current.get(q.id);
      if (going) return going;
      const flight = (async () => {
        const sent = await call(tripId, '/entries', {
          method: 'POST',
          body: JSON.stringify(q.input),
        });
        if (sent.ok) {
          const entry = sent.data as Entry;
          sentAs.current.set(q.id, entry.id);
          changes.current++;
          writeQueue(
            tripId,
            readQueue(tripId).filter((x) => x.id !== q.id),
          );
          showEntries((list) => list.map((e) => (e.id === q.id ? entry : e)));
        } else if (sent.error !== OFFLINE) {
          // Refused: kept and shown with the reason, to send again or remove (#475). Never dropped:
          // it was written by hand and exists nowhere else.
          const failed = sent.error ?? OFFLINE;
          writeQueue(
            tripId,
            readQueue(tripId).map((x) => (x.id === q.id ? { ...x, failed } : x)),
          );
          showEntries((list) => list.map((e) => (e.id === q.id ? { ...e, failed } : e)));
        }
        return sent;
      })().finally(() => flights.current.delete(q.id));
      flights.current.set(q.id, flight);
      return flight;
    },
    [tripId, showEntries],
  );

  /** The id to change: a waiting entry that is being sent, or was, goes by its server id. */
  const settledId = useCallback(async (id: string) => {
    await flights.current.get(id);
    return sentAs.current.get(id) ?? id;
  }, []);

  const saveLocal = (next: Course) => {
    try {
      localStorage.setItem(localKey(tripId), JSON.stringify(next));
    } catch {
      // Private mode or full storage: the course still works until the tab closes.
    }
  };

  const synced = useRef<Synced>(readSynced(tripId));
  const agree = (next: Synced) => {
    synced.current = next;
    store(syncedKey(tripId), JSON.stringify(next));
  };
  // The newest course waiting to go up, and whether a save is on its way (one at a time).
  const wanted = useRef<Course | null>(null);
  const sending = useRef(false);

  // Sends the course on top of the version this phone last saw. If another screen saved first,
  // merges (#483) and sends again; if it cannot reach the server, remembers to send it (#382).
  const pushCourse = (next: Course) => {
    store(dirtyKey(tripId), '1');
    wanted.current = next;
    if (sending.current) return;
    sending.current = true;
    void (async () => {
      let conflicts = 0;
      while (wanted.current) {
        const send = wanted.current;
        wanted.current = null;
        const base = synced.current.version;
        const res = await call(tripId, '/course', {
          method: 'PUT',
          body: JSON.stringify({ course: send, ...(base !== undefined ? { base } : {}) }),
        });
        const data = res.data as { version?: string; course?: Course } | null;
        if (res.ok) {
          agree({
            ...(data?.version !== undefined ? { version: data.version } : {}),
            course: send,
          });
          if (!wanted.current) store(dirtyKey(tripId), null);
        } else if (data?.course && typeof data.version === 'string' && conflicts++ < 3) {
          // Another screen saved first: keep its changes, lay only mine on top, try again.
          const mine = wanted.current ?? send;
          const merged = mergeCourse(data.course, synced.current.course, mine);
          agree({ version: data.version, course: data.course });
          setCourseState(merged);
          saveLocal(merged);
          wanted.current = merged;
        } else {
          // Offline or refused: stays marked to send; the newest wish is kept for next time.
          wanted.current = null;
          break;
        }
      }
      sending.current = false;
    })();
  };

  // Back online (a subway exit, hotel Wi-Fi) or back to the app: load again, sending what waits
  // and picking up what another screen changed meanwhile (#483).
  const [attempt, setAttempt] = useState(0);
  const loadedAt = useRef(0);
  useEffect(() => {
    const again = () => setAttempt((n) => n + 1);
    const back = () => {
      if (
        document.visibilityState === 'visible' &&
        (readQueue(tripId).length || Date.now() - loadedAt.current > 30_000)
      )
        again();
    };
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', back);
    };
  }, [tripId]);

  useEffect(() => {
    let stale = false;
    const before = changes.current;
    void call(tripId, '').then(async (res) => {
      if (stale) return;
      if (!res.ok) {
        // Offline: show what this phone kept from last time, plus what waits to be sent.
        const first = live.current === 'loading';
        setEntries((now) => {
          if (!first && now.length) return now;
          const kept = [...readEntries(tripId), ...readQueue(tripId).map(pendingEntry)];
          return [...kept, ...now.filter((e) => !kept.some((k) => k.id === e.id))];
        });
        return setStatus('offline');
      }
      loadedAt.current = Date.now();
      const body = res.data as { entries?: Entry[]; course?: Course; version?: string };
      // Send what was written offline, in order; keep what still cannot go (#384).
      let saved = body.entries ?? [];
      let mine = 0;
      for (const { id } of readQueue(tripId)) {
        // As it is now: it may have been edited or removed while the one before was sent.
        const q = readQueue(tripId).find((x) => x.id === id);
        if (!q) continue;
        const sent = await sendQueued(q);
        if (stale) return;
        if (!sent.ok) continue;
        mine++;
        saved = withEntry(saved, sent.data as Entry);
      }
      // Something was saved or removed after this list was asked for: ask again (#745).
      if (changes.current !== before + mine) return setAttempt((n) => n + 1);
      setEntries([...saved, ...readQueue(tripId).map(pendingEntry)]);
      keepEntries(tripId, saved);
      const remote = body.course ?? {};
      const version = typeof body.version === 'string' ? body.version : undefined;
      if (localStorage.getItem(dirtyKey(tripId))) {
        // Changed while offline: send it on top of the version it started from; if another screen
        // saved since, only this phone's changes are laid over theirs (#483).
        if (!sending.current) pushCourse(readLocal(tripId));
      } else if (Object.keys(remote).length) {
        if (!sending.current) {
          agree({ ...(version !== undefined ? { version } : {}), course: remote });
          setCourseState(remote);
          saveLocal(remote);
        }
      } else {
        agree({ ...(version !== undefined ? { version } : {}), course: {} });
        // First visit after the server arrived: move the course kept on this phone up.
        const local = readLocal(tripId);
        if (Object.keys(local).length) pushCourse(local);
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
    async (typed: NewEntry) => {
      // An id made here, so sending it again after a lost reply saves it once (#480).
      const id = newId();
      const input = { ...typed, ...(id ? { id } : {}) };
      const res = await call(tripId, '/entries', { method: 'POST', body: JSON.stringify(input) });
      if (!res.ok) {
        // Offline: keep it on this phone and send it later (#384). Not my own places: the course
        // points at their server id, which they do not have yet.
        if (res.error !== OFFLINE || input.kind === 'place') return res.error ?? OFFLINE;
        const q = {
          // Carries the id it will have on the server, so a draft edit stays with it (#746).
          id: 'q:' + (id ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
          input,
        };
        writeQueue(tripId, [...readQueue(tripId), q]);
        setEntries((list) => [...list, pendingEntry(q)]);
        return null;
      }
      changes.current++;
      showEntries((list) => withEntry(list, res.data as Entry));
      return null;
    },
    [tripId, showEntries],
  );

  const update = useCallback(
    async (
      which: string,
      patch: Partial<Pick<Entry, 'title' | 'body' | 'url' | 'time' | 'rating'>>,
    ) => {
      const id = await settledId(which);
      if (id.startsWith('q:')) {
        writeQueue(
          tripId,
          readQueue(tripId).map((q) =>
            q.id === id ? { ...q, input: { ...q.input, ...patch } } : q,
          ),
        );
        setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
        return null;
      }
      const res = await call(tripId, `/entries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      if (!res.ok) return res.error ?? OFFLINE;
      changes.current++;
      showEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
      return null;
    },
    [tripId, showEntries, settledId],
  );

  const remove = useCallback(
    async (which: string) => {
      const id = await settledId(which);
      if (id.startsWith('q:')) {
        // Not sent yet: only this phone has it.
        writeQueue(
          tripId,
          readQueue(tripId).filter((q) => q.id !== id),
        );
        setEntries((list) => list.filter((e) => e.id !== id));
        return null;
      }
      const res = await call(tripId, `/entries/${id}`, { method: 'DELETE' });
      if (!res.ok) return res.error ?? OFFLINE;
      changes.current++;
      showEntries((list) => list.filter((e) => e.id !== id));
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

  const retry = useCallback(
    async (id: string) => {
      const q = readQueue(tripId).find((x) => x.id === id);
      if (!q) return null;
      const sent = await sendQueued(q);
      return sent.ok ? null : (sent.error ?? OFFLINE);
    },
    [tripId, sendQueued],
  );

  const places = useMemo(
    () => [...PLACES, ...entries.filter((e) => e.kind === 'place').map(entryToPlace)],
    [entries],
  );

  return { id: tripId, status, entries, course, places, setCourse, add, update, remove, retry };
}
