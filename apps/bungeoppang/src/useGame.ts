import { useCallback, useEffect, useState } from 'react';
import { load, save, SAVE_KEY } from './game/save.ts';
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

/** Game state persisted to localStorage on every change (the state is small, a few KB). */
export function useGame(): [GameState, (change: (g: GameState) => GameState) => void] {
  const [game, setGame] = useState(() => rollDay(load(readSave()), today()));

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, save(game));
    } catch {
      // Quota or privacy mode: keep playing in memory.
    }
  }, [game]);

  const update = useCallback((change: (g: GameState) => GameState) => setGame(change), []);
  return [game, update];
}
