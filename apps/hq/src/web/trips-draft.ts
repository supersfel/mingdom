import { useCallback, useRef, useState } from 'react';

/** Trips had drafts first; the name stays so nothing being typed on the phone is lost (#746). */
const PREFIX = 'mingdom.trips.draft.';

function read<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return initial;
    const value: unknown = JSON.parse(raw);
    // Same shape only (an old draft of another form must not break this one).
    if (typeof value !== typeof initial) return initial;
    if (initial && typeof initial === 'object')
      return { ...initial, ...(value as Partial<T>) } as T;
    return value as T;
  } catch {
    return initial;
  }
}

/**
 * Text being typed, kept on this phone until it is saved or the box is closed (#485): switching
 * tabs, a reload or the app closing must not throw away what was written by hand.
 * Returns the value, a setter, and `clear` for after a save.
 */
export function useDraft<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => read(key, initial));
  // `initial` is a fresh literal each render, and can change (a note edited twice).
  const empty = useRef(initial);
  empty.current = initial;
  const set = useCallback(
    (next: T | ((prev: T) => T)) =>
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        try {
          if (JSON.stringify(v) === JSON.stringify(empty.current))
            localStorage.removeItem(PREFIX + key);
          else localStorage.setItem(PREFIX + key, JSON.stringify(v));
        } catch {
          // Private mode or full storage: kept until the tab closes.
        }
        return v;
      }),
    [key],
  );
  const clear = useCallback(() => {
    // Not inside the state update: that never runs when the box closed while saving (#746).
    dropDraft(key);
    setValue(empty.current);
  }, [key]);
  return [value, set, clear] as const;
}

/** Forgets a draft without touching what is on screen. */
export function dropDraft(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Private mode: nothing was kept.
  }
}

/** Whether a draft is waiting under this key (to reopen its box). */
export const hasDraft = (key: string) => {
  try {
    return localStorage.getItem(PREFIX + key) !== null;
  } catch {
    return false;
  }
};

export type SendState = 'idle' | 'sending' | 'failed';

/**
 * One send at a time, its state kept by the screen instead of the sheet: a sheet closed while
 * sending still tells when it failed, and opening it again cannot send twice (#746).
 */
export function useSending<T>(send: (input: T) => Promise<void>) {
  const [state, setState] = useState<SendState>('idle');
  const going = useRef(false);
  const run = useCallback(
    async (input: T): Promise<boolean> => {
      if (going.current) return false;
      going.current = true;
      setState('sending');
      try {
        await send(input);
        setState('idle');
        return true;
      } catch {
        setState('failed');
        return false;
      } finally {
        going.current = false;
      }
    },
    [send],
  );
  return { state, run };
}
