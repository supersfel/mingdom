import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createPlayer,
  loadSettings,
  saveSettings,
  type HumKind,
  type Settings,
} from './feedback.ts';
import { bakeGauge } from './game/bake.ts';
import { cuesFor, sizzleLevel, type Cue } from './game/cues.ts';
import { makeHum, makeSound } from './sounds.ts';
import { ArtDefs } from './art/ArtDefs.tsx';
import { RecordsScreen, SettingsScreen, StoreScreen } from './Screens.tsx';
import { Sheet } from './Sheet.tsx';
import { Shop } from './Shop.tsx';
import {
  bakeUnitMs,
  closeLid,
  nextCustomerInMs,
  dropImpatient,
  openLid,
  pauseCustomers,
  perfectBonusMs,
  rescue,
  rollDay,
  spawnCustomer,
} from './game/state.ts';
import { buzz } from './embed.ts';
import { ModeChoice } from './ModeChoice.tsx';
import { useDevice } from './useDevice.ts';
import { useFold } from './useFold.ts';
import { today, useGame } from './useGame.ts';
import { useInstall } from './useInstall.ts';

/** The clock ticks every second; a gap this long means the phone had put the app to sleep. */
const ASLEEP_MS = 5_000;

export function App() {
  const [sheet, setSheet] = useState<'store' | 'records' | 'settings' | null>(null);
  const install = useInstall();
  const closeSheet = useCallback(() => setSheet(null), []);
  const [game, update] = useGame();
  const [fold, foldDispatch] = useFold();
  // Sound, vibration and play mode (fold mode or button mode).
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  // Can this phone fold? Read from its model or the unfolded screen, else asked once.
  const device = useDevice(fold.wide);
  const isFoldable = device.kind === 'foldable';
  useEffect(() => {
    if (isFoldable) foldDispatch({ type: 'foldable' });
  }, [isFoldable, foldDispatch]);
  // Fold mode only works where folding can be seen.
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
  // sight, folded shut in fold mode, or covered by the shop/records/settings sheet, #611) the shop
  // is paused: nobody new arrives and those waiting lose no patience.
  const gameRef = useRef(game);
  gameRef.current = game;
  const foldedRef = useRef(false);
  // The first-run "어떻게 구울까요?" question covers the shop too (#613).
  foldedRef.current =
    fold.hidden || (foldMode && fold.closed) || sheet !== null || device.kind === 'unknown';
  const lastSpawn = useRef(Date.now());
  const lastTick = useRef(Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      const dt = Math.max(0, t - lastTick.current);
      lastTick.current = t;
      // Phones keep the app open for days: the date can change under a running shop (#716).
      const day = today();
      // A sleeping phone stops this timer, and the app is in sight again before it next runs, so the
      // time asleep is only seen here as a long gap: it counts as paused too (#717).
      if (dt > ASLEEP_MS || gameRef.current.mold.closedAt !== null || foldedRef.current) {
        lastSpawn.current += dt;
        update((g) => pauseCustomers(rollDay(g, day), dt, t));
        return;
      }
      const spawn = t - lastSpawn.current >= nextCustomerInMs(gameRef.current);
      if (spawn) lastSpawn.current = t;
      update((g) => {
        const stayed = rescue(dropImpatient(rollDay(g, day), t));
        return spawn ? spawnCustomer(stayed, t, Math.random) : stayed;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [update]);

  const player = useMemo(
    () =>
      createPlayer({
        makeSound,
        makeHum,
        vibrate: (pattern) => buzz(pattern),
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
  // The sizzle under the closed lid, louder as the bread heads toward burning.
  const closedAt = game.mold.closedAt;
  useEffect(() => {
    if (closedAt === null) {
      player.hum('sizzle', 0, settingsRef.current);
      return;
    }
    const tick = () => {
      const g = gameRef.current;
      const at = bakeGauge(Date.now() - closedAt, perfectBonusMs(g), bakeUnitMs(g)).at;
      player.hum('sizzle', sizzleLevel(at), settingsRef.current);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => {
      clearInterval(id);
      player.hum('sizzle', 0, settingsRef.current);
    };
  }, [closedAt, player]);
  const hum = useCallback(
    (kind: HumKind, strength: number) => player.hum(kind, strength, settingsRef.current),
    [player],
  );
  const playCue = useCallback((cue: Cue) => player.play(cue, settingsRef.current), [player]);
  const changeSettings = useCallback((next: Settings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const setFoldMode = useCallback(
    (on: boolean) => {
      if (on) device.set('foldable');
      changeSettings({ ...settingsRef.current, foldToBake: on });
    },
    [device, changeSettings],
  );
  const chooseMode = useCallback(
    (fold: boolean) => {
      device.set(fold ? 'foldable' : 'plain');
      changeSettings({ ...settingsRef.current, foldToBake: fold });
    },
    [device, changeSettings],
  );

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
        onHum={hum}
        onLid={onLid}
        onMenu={setSheet}
      />
      {device.kind === 'unknown' && <ModeChoice onChoose={chooseMode} />}
      {sheet === 'store' && (
        <Sheet label="상점" onClose={closeSheet}>
          <StoreScreen game={game} update={update} />
        </Sheet>
      )}
      {sheet === 'records' && (
        <Sheet label="기록" onClose={closeSheet}>
          <RecordsScreen game={game} />
        </Sheet>
      )}
      {sheet === 'settings' && (
        <Sheet label="설정" onClose={closeSheet}>
          <SettingsScreen
            settings={settings}
            onSettings={changeSettings}
            foldable={isFoldable || !device.surelyPlain}
            foldOn={foldMode}
            onFoldMode={setFoldMode}
            canVibrate={typeof navigator.vibrate === 'function'}
            onInstall={install}
          />
        </Sheet>
      )}
    </div>
  );
}
