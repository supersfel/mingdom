import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPlayer, loadSettings, saveSettings, type Settings } from './feedback.ts';
import { cuesFor } from './game/cues.ts';
import { makeSound } from './sounds.ts';
import { MoneyBadge } from './Money.tsx';
import { RecordsScreen, StoreScreen } from './Screens.tsx';
import { Shop } from './Shop.tsx';
import { closeLid, customerEveryMs, dropImpatient, openLid, spawnCustomer } from './game/state.ts';
import { useFold } from './useFold.ts';
import { useGame } from './useGame.ts';

const TABS = [
  { id: 'shop', label: '가게', icon: 'M4 10h16l-1.5-5h-13zM5 10v9h14v-9M9 19v-5h6v5' },
  { id: 'store', label: '상점', icon: 'M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0' },
  { id: 'records', label: '기록', icon: 'M5 19V11M12 19V5M19 19v-6' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function App() {
  const [tab, setTab] = useState<TabId>('shop');
  const [game, update] = useGame();
  const [fold, foldDispatch] = useFold();
  const money = game.money;

  const setLid = useCallback(
    (closed: boolean) => update((g) => (closed ? closeLid(g, Date.now()) : openLid(g, Date.now()))),
    [update],
  );

  // A save from earlier may still have the lid closed: open it if the fold is open, else sync.
  const synced = useRef(false);
  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    if (game.mold.closedAt === null) return;
    if (fold.canDetect && fold.wide) setLid(false);
    else foldDispatch({ type: 'manual', closed: true });
  }, [game.mold.closedAt, fold.canDetect, fold.wide, foldDispatch, setLid]);

  // Folding / unfolding (or the lid button) opens and closes the mold.
  const lastClosed = useRef(fold.closed);
  useEffect(() => {
    if (fold.closed === lastClosed.current) return;
    lastClosed.current = fold.closed;
    setLid(fold.closed);
  }, [fold.closed, setLid]);

  // While there is batter in the mold, going to the background counts as folding.
  const armed = game.mold.slots.some((s) => s.stage !== 'empty') || game.mold.closedAt !== null;
  useEffect(() => foldDispatch({ type: 'arm', armed }), [armed, foldDispatch]);

  // Customers come and go on a one-second clock.
  const gameRef = useRef(game);
  gameRef.current = game;
  const lastSpawn = useRef(Date.now());
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      const spawn = t - lastSpawn.current >= customerEveryMs(gameRef.current);
      if (spawn) lastSpawn.current = t;
      update((g) => {
        const stayed = dropImpatient(g, t);
        return spawn ? spawnCustomer(stayed, t, Math.random) : stayed;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [update]);

  // Sounds and vibration for what just happened. Audio unlocks on the first touch.
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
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
      <main className="screen" key={tab}>
        {tab === 'shop' && (
          <>
            <header className="header">
              <div>
                <p className="eyebrow">오늘도 따끈하게</p>
                <h1>붕어빵 가게</h1>
              </div>
              <MoneyBadge money={money} />
            </header>
            <Shop
              game={game}
              update={update}
              wide={fold.wide}
              canDetect={fold.canDetect}
              onLid={onLid}
            />
          </>
        )}
        {tab === 'store' && <StoreScreen game={game} update={update} />}
        {tab === 'records' && (
          <RecordsScreen game={game} settings={settings} onSettings={changeSettings} />
        )}
      </main>

      <nav className="tabbar" aria-label="메인 탭">
        <div className="tabbar__inner" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab ${tab === t.id ? 'is-active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
                <path
                  d={t.icon}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
