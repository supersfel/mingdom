import { useCallback, useState } from 'react';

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
  const set = useCallback(
    (next: T | ((prev: T) => T)) =>
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        try {
          if (JSON.stringify(v) === JSON.stringify(initial)) localStorage.removeItem(PREFIX + key);
          else localStorage.setItem(PREFIX + key, JSON.stringify(v));
        } catch {
          // Private mode or full storage: kept until the tab closes.
        }
        return v;
      }),
    // `initial` is a fresh literal each render; its contents are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  const clear = useCallback(() => set(initial), [set, initial]);
  return [value, set, clear] as const;
}

/** Whether a draft is waiting under this key (to reopen its box). */
export const hasDraft = (key: string) => {
  try {
    return localStorage.getItem(PREFIX + key) !== null;
  } catch {
    return false;
  }
};
