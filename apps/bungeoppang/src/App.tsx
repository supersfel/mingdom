import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPlayer, loadSettings, saveSettings, type Settings } from './feedback.ts';
import { cuesFor, type Cue } from './game/cues.ts';
import { makeSound } from './sounds.ts';
import { ArtDefs } from './art/ArtDefs.tsx';
import { RecordsScreen, StoreScreen } from './Screens.tsx';
import { Sheet } from './Sheet.tsx';
import { Shop } from './Shop.tsx';
import {
  closeLid,
  customerEveryMs,
  dropImpatient,
  openLid,
  pauseCustomers,
  rescue,
  spawnCustomer,
} from './game/state.ts';
import { useFold } from './useFold.ts';
import { useGame } from './useGame.ts';

export function App() {
  const [sheet, setSheet] = useState<'store' | 'records' | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);
  const [game, update] = useGame();
  const [fold, foldDispatch] = useFold();
  // Sound, vibration and play mode (fold mode or button mode).
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // Fold mode only works where folding can be seen (the screen has been wide).
  const foldMode = settings.foldToBake && fold.canDetect;

  const setLid = useCallback(
    (closed: boolean, at = Date.now()) =>
      update((g) => (closed ? closeLid(g, at) : openLid(g, at))),
    [update],
  );

  // A save from earlier may still have the lid closed: open it if the fold is open, else sync.
  const synced = useRef(false);
  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    if (game.mold.closedAt === null || !settings.foldToBake) return;
    if (fold.canDetect && fold.wide) setLid(false);
    else foldDispatch({ type: 'manual', closed: true });
  }, [game.mold.closedAt, fold.canDetect, fold.wide, foldDispatch, setLid, settings.foldToBake]);

  // Folding / unfolding (or the lid button) opens and closes the mold.
  const lastClosed = useRef(fold.closed);
  useEffect(() => {
    if (fold.closed === lastClosed.current) return;
    lastClosed.current = fold.closed;
    if (!foldMode) return;
    // Judge the bake at the moment of unfolding, not after the screen settled.
    setLid(fold.closed, fold.closed ? Date.now() : (fold.openedAt ?? Date.now()));
  }, [fold.closed, fold.openedAt, setLid, foldMode]);

  // While there is batter in the mold, going to the background counts as folding.
  const armed = game.mold.slots.some((s) => s.stage !== 'empty') || game.mold.closedAt !== null;
  useEffect(
    () => foldDispatch({ type: 'arm', armed: armed && foldMode }),
    [armed, foldMode, foldDispatch],
  );

  // Customers come and go on a one-second clock. While the mold is shut (or the app is out of
  // sight, or folded shut in fold mode) the shop is paused: nobody new arrives and those waiting lose no patience.
  const gameRef = useRef(game);
  gameRef.current = game;
  const foldedRef = useRef(false);
  foldedRef.current = fold.hidden || (foldMode && fold.closed);
  const lastSpawn = useRef(Date.now());
  const lastTick = useRef(Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      const dt = Math.max(0, t - lastTick.current);
      lastTick.current = t;
      if (gameRef.current.mold.closedAt !== null || foldedRef.current) {
        lastSpawn.current += dt;
        update((g) => pauseCustomers(g, dt));
        return;
      }
      const spawn = t - lastSpawn.current >= customerEveryMs(gameRef.current);
      if (spawn) lastSpawn.current = t;
      update((g) => {
        const stayed = rescue(dropImpatient(g, t));
        return spawn ? spawnCustomer(stayed, t, Math.random) : stayed;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [update]);

  const player = useMemo(
    () =>
      createPlayer({
        makeSound,
        vibrate: (pattern) => {
          if ('vibrate' in navigator) navigator.vibrate(pattern);
        },
      }),
    [],
  );
  useEffect(() => {
    const unlock = () => {
      player.unlock();
      stop();
    };
    const stop = () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return stop;
  }, [player]);
  const prevGame = useRef(game);
  useEffect(() => {
    const cues = cuesFor(prevGame.current, game);
    prevGame.current = game;
    for (const cue of cues) player.play(cue, settingsRef.current);
  }, [game, player]);
  const playCue = useCallback((cue: Cue) => player.play(cue, settingsRef.current), [player]);
  const changeSettings = useCallback((next: Settings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const onLid = useCallback(
    (closed: boolean) => {
      setLid(closed);
      foldDispatch({ type: 'manual', closed });
    },
    [setLid, foldDispatch],
  );

  return (
    <div className="app">
      <ArtDefs />
      <Shop
        game={game}
        update={update}
        wide={fold.wide}
        folded={foldMode && fold.closed}
        canDetect={foldMode}
        onCue={playCue}
        onLid={onLid}
        onMenu={setSheet}
      />
      {sheet === 'store' && (
        <Sheet label="상점" onClose={closeSheet}>
          <StoreScreen game={game} update={update} />
        </Sheet>
      )}
      {sheet === 'records' && (
        <Sheet label="기록" onClose={closeSheet}>
          <RecordsScreen game={game} settings={settings} onSettings={changeSettings} />
        </Sheet>
      )}
    </div>
  );
}
