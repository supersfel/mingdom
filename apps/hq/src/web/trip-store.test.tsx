// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Entry } from './trip-store.ts';
import { useTripStore } from './trip-store.ts';

/** What was written by hand must never vanish because of when it was saved (#745). */
const ID = 'test-trip';
const QUEUE = `mingdom.trips.queue.${ID}`;

const entry = (id: string, body: string): Entry => ({
  id,
  kind: 'note',
  scope: 'trip',
  title: '',
  body,
  url: '',
  time: '',
});
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

/** A tiny server; `hold` pauses the next matching reply until it is released. */
function server(saved: Entry[] = []) {
  const db = [...saved];
  const holds: { match: string; gate: Promise<void> }[] = [];
  const state = { offline: false, gets: 0, held: 0 };
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (state.offline) throw new TypeError('offline');
    let reply: Response;
    if (method === 'POST') {
      const input = JSON.parse(String(init?.body)) as Entry;
      if (!db.some((e) => e.id === input.id)) db.push({ ...entry(input.id, ''), ...input });
      reply = json(
        db.find((e) => e.id === input.id),
        201,
      );
    } else if (method === 'DELETE') {
      db.splice(
        db.findIndex((e) => url.endsWith(e.id)),
        1,
      );
      reply = json({});
    } else {
      state.gets++;
      reply = json({ entries: db, course: {} });
    }
    const i = holds.findIndex((h) => h.match === method);
    if (i >= 0) {
      const [hold] = holds.splice(i, 1);
      state.held++;
      await hold!.gate;
    }
    return reply;
  };
  vi.stubGlobal('fetch', vi.fn(fetchImpl));
  const hold = (match: string) => {
    let release!: () => void;
    holds.push({ match, gate: new Promise<void>((r) => (release = r)) });
    return () => release();
  };
  return { db, state, hold };
}

const open = () => renderHook(() => useTripStore(ID));
const bodies = (list: Entry[]) => list.map((e) => e.body);
const note = (body: string) => ({ kind: 'note' as const, scope: 'trip', body });

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useTripStore keeps what I wrote', () => {
  it('written while older offline notes are being sent', async () => {
    localStorage.setItem(
      QUEUE,
      JSON.stringify([{ id: 'q:1', input: { ...note('먼저 적은 것'), id: 'a1' } }]),
    );
    const s = server();
    const release = s.hold('POST');
    const { result } = open();
    await waitFor(() => expect(s.state.held).toBe(1));
    s.state.offline = true; // the connection drops again, and I write one more
    await act(() => result.current.add(note('나중에 적은 것')));
    s.state.offline = false;
    await act(async () => release());
    await waitFor(() => expect(bodies(result.current.entries)).toContain('먼저 적은 것'));
    expect(bodies(result.current.entries)).toContain('나중에 적은 것');
    const everywhere = JSON.stringify(s.db) + localStorage.getItem(QUEUE);
    expect(everywhere).toContain('나중에 적은 것');
  });

  it('edited or removed while waiting notes are being sent', async () => {
    localStorage.setItem(
      QUEUE,
      JSON.stringify([
        { id: 'q:1', input: { ...note('하나'), id: 'a1' } },
        { id: 'q:2', input: { ...note('둘'), id: 'a2' } },
        { id: 'q:3', input: { ...note('셋'), id: 'a3' } },
      ]),
    );
    const s = server();
    const release = s.hold('POST');
    const { result } = open();
    await waitFor(() => expect(s.state.held).toBe(1));
    await act(() => result.current.update('q:2', { body: '둘 고침' }));
    await act(() => result.current.remove('q:3'));
    await act(async () => release());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await waitFor(() => expect(bodies(result.current.entries)).toEqual(['하나', '둘 고침']));
    expect(bodies(s.db)).toEqual(['하나', '둘 고침']);
  });

  it('saved while the list is loading again', async () => {
    const s = server([entry('a0', '예전 것')]);
    const { result } = open();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const release = s.hold('GET');
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(s.state.held).toBe(1));
    await act(() => result.current.add(note('방금 적은 것')));
    await act(async () => release());
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(bodies(result.current.entries)).toEqual(['예전 것', '방금 적은 것']);
  });

  it('removed while the list is loading again stays removed', async () => {
    const s = server([entry('a0', '지울 것'), entry('a1', '남길 것')]);
    const { result } = open();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const release = s.hold('GET');
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(s.state.held).toBe(1));
    await act(() => result.current.remove('a0'));
    await act(async () => release());
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(bodies(result.current.entries)).toEqual(['남길 것']);
  });

  it('shows once when the load already had it before the save answered', async () => {
    const s = server();
    const { result } = open();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const release = s.hold('POST');
    let saving!: Promise<string | null>;
    act(() => void (saving = result.current.add(note('한 번만'))));
    await waitFor(() => expect(s.state.held).toBe(1));
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(bodies(result.current.entries)).toEqual(['한 번만']));
    await act(async () => {
      release();
      await saving;
    });
    expect(bodies(result.current.entries)).toEqual(['한 번만']);
  });

  it('saved online, then opened again without a connection', async () => {
    const s = server([entry('a0', '지울 것')]);
    const first = open();
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    await act(() => first.result.current.add(note('호텔에서 적은 것')));
    await act(() => first.result.current.remove('a0'));
    first.unmount();
    s.state.offline = true;
    const again = open();
    await waitFor(() => expect(again.result.current.status).toBe('offline'));
    expect(bodies(again.result.current.entries)).toEqual(['호텔에서 적은 것']);
  });
});
