import { useCallback, useEffect, useState } from 'react';
import { guessDevice, type DeviceKind } from './game/device.ts';

/** '1': this phone folds (seen unfolded, recognised, or the player said so). '0': it does not. */
export const FOLDABLE_KEY = 'bungeoppang:foldable';

type Stored = 'foldable' | 'plain' | null;

function readStored(): Stored {
  try {
    const v = localStorage.getItem(FOLDABLE_KEY);
    return v === '1' ? 'foldable' : v === '0' ? 'plain' : null;
  } catch {
    return null;
  }
}

function store(kind: 'foldable' | 'plain') {
  try {
    localStorage.setItem(FOLDABLE_KEY, kind === 'foldable' ? '1' : '0');
  } catch {
    // storage blocked: asked again next visit
  }
}

interface UAData {
  getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }>;
}

async function readModel(): Promise<string | undefined> {
  const data = (navigator as Navigator & { userAgentData?: UAData }).userAgentData;
  if (!data?.getHighEntropyValues) return undefined;
  try {
    const timeout = new Promise<undefined>((r) => setTimeout(() => r(undefined), 800));
    const read = data.getHighEntropyValues(['model']).then((v) => v.model);
    return await Promise.race([read, timeout]);
  } catch {
    return undefined;
  }
}

export interface Device {
  /** 'checking' while the model is being read. */
  kind: DeviceKind | 'checking';
  /** Surely not foldable (iPhone, computer): fold options are not shown at all. */
  surelyPlain: boolean;
  /** The player says which phone this is (also used when the fold is seen). */
  set: (kind: 'foldable' | 'plain') => void;
}

/** Works out once whether this phone can fold, remembering the answer. */
export function useDevice(wide: boolean): Device {
  const [surelyPlain] = useState(
    () =>
      guessDevice({ ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints ?? 0 }) ===
      'plain',
  );
  const [kind, setKind] = useState<DeviceKind | 'checking'>(
    () => readStored() ?? (wide ? 'foldable' : surelyPlain ? 'plain' : 'checking'),
  );
  const set = useCallback((next: 'foldable' | 'plain') => {
    store(next);
    setKind(next);
  }, []);

  // The unfolded screen proves it.
  useEffect(() => {
    if (wide) set('foldable');
  }, [wide, set]);

  useEffect(() => {
    if (kind !== 'checking') return;
    let live = true;
    void readModel().then((model) => {
      if (!live) return;
      const guess = guessDevice({
        ua: navigator.userAgent,
        touchPoints: navigator.maxTouchPoints ?? 0,
        model,
      });
      if (guess === 'foldable') set('foldable');
      else setKind(guess);
    });
    return () => {
      live = false;
    };
  }, [kind, set]);

  return { kind, surelyPlain, set };
}
