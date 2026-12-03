import type { Cue } from './game/cues.ts';

export interface Settings {
  sound: boolean;
  vibrate: boolean;
  /** Fold mode: folding the phone shuts the lid. Off = button mode, the fold is ignored. */
  foldToBake: boolean;
}

export const SETTINGS_KEY = 'bungeoppang:settings';
const DEFAULTS: Settings = { sound: true, vibrate: true, foldToBake: true };

export function loadSettings(): Settings {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    if (typeof data !== 'object' || data === null) return { ...DEFAULTS };
    const { sound, vibrate, foldToBake } = data as Record<string, unknown>;
    return {
      foldToBake: typeof foldToBake === 'boolean' ? foldToBake : DEFAULTS.foldToBake,
      sound: typeof sound === 'boolean' ? sound : DEFAULTS.sound,
      vibrate: typeof vibrate === 'boolean' ? vibrate : DEFAULTS.vibrate,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // storage blocked: settings last for this visit only
  }
}

/** Buzz patterns in ms. Quiet cues have none. */
export const VIBRATION: Record<Cue, number[] | null> = {
  close: [40],
  open: [20],
  perfect: [30, 60, 30],
  burnt: [120],
  sale: [20],
  customer: null,
  pourGood: [12],
  spill: [15, 40, 15],
};

type Sound = (cue: Cue) => void;

/**
 * Plays cues. Browsers only allow audio after a user gesture, so sounds start after `unlock()`;
 * the audio engine itself is created lazily then.
 */
export function createPlayer(deps: {
  makeSound: () => Sound;
  vibrate: (pattern: number[]) => void;
}) {
  let sound: Sound | null = null;
  return {
    unlock() {
      sound ??= deps.makeSound();
    },
    play(cue: Cue, s: Settings) {
      const pattern = VIBRATION[cue];
      if (s.vibrate && pattern) deps.vibrate(pattern);
      if (s.sound && sound) sound(cue);
    },
  };
}
