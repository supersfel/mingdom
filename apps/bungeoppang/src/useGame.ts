import { useCallback, useEffect, useRef, useState } from 'react';
import { BROKEN_KEY, load, read, save, SAVE_KEY } from './game/save.ts';
import { rollDay } from './game/state.ts';
import type { GameState } from './game/types.ts';

/** Local calendar day, e.g. 2026-12-02. */
export const today = () => {
  const d = new Date(Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function readSave(): string | null {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null; // storage blocked (private mode etc.): play without saving
  }
}

/**
 * The game to start with. A save this version cannot read (an older offline copy of the app met a
 * newer save) is put aside rather than overwritten, and comes back when it can be read again,
 * unless the shop has sold more since.
 */
function start(text: string | null): GameState {
  const game = read(text);
  try {
    if (text && !game) {
      localStorage.setItem(BROKEN_KEY, text);
      return newDay(load(null));
    }
    const aside = read(localStorage.getItem(BROKEN_KEY));
    if (aside && aside.stats.sold >= (game?.stats.sold ?? 0)) {
      localStorage.setItem(SAVE_KEY, save(aside));
      localStorage.removeItem(BROKEN_KEY);
      return newDay(aside);
    }
  } catch {
    // storage blocked or full: start with what could be read
  }
  return newDay(game ?? load(null));
}
const newDay = (g: GameState) => rollDay(g, today());

/**
 * Game state persisted to localStorage on every change (the state is small, a few KB).
 * The installed app and a browser tab share one save, so every write first checks that nobody else
 * has written since: if someone has, their progress is taken instead of being overwritten.
 */
export function useGame(): [GameState, (change: (g: GameState) => GameState) => void] {
  const [game, setGame] = useState(() => start(readSave()));
  /** The save as this window last read or wrote it. */
  const known = useRef<string | null>(null);
  /** The state taken from another window: already saved, not written back. */
  const adopted = useRef<GameState | null>(null);

  const adopt = useCallback((text: string) => {
    const theirs = read(text);
    if (!theirs) return;
    known.current = text;
    const next = newDay(theirs);
    adopted.current = next;
    setGame(next);
  }, []);

  useEffect(() => {
    if (adopted.current === game) return;
    const text = readSave();
    const foreign = known.current !== null && text !== null && text !== known.current;
    if (foreign && read(text)) {
      // Out of sight: leave the save alone, and catch up when back in sight.
      if (!document.hidden) adopt(text);
      return;
    }
    try {
      if (foreign) localStorage.setItem(BROKEN_KEY, text);
      const mine = save(game);
      localStorage.setItem(SAVE_KEY, mine);
      known.current = mine;
    } catch {
      // Quota or privacy mode: keep playing in memory.
    }
  }, [game, adopt]);

  useEffect(() => {
    const catchUp = () => {
      const text = readSave();
      if (!document.hidden && text !== null && text !== known.current) adopt(text);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === SAVE_KEY) catchUp();
    };
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', catchUp);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', catchUp);
    };
  }, [adopt]);

  const update = useCallback((change: (g: GameState) => GameState) => setGame(change), []);
  return [game, update];
}
