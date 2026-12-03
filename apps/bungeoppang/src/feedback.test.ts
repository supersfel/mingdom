import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPlayer, loadSettings, saveSettings, SETTINGS_KEY } from './feedback.ts';

beforeEach(() => localStorage.clear());

describe('settings', () => {
  it('defaults to sound and vibration on', () => {
    expect(loadSettings()).toEqual({ sound: true, vibrate: true, foldToBake: true });
  });
  it('round-trips and ignores junk', () => {
    saveSettings({ sound: false, vibrate: true, foldToBake: false });
    expect(loadSettings()).toEqual({ sound: false, vibrate: true, foldToBake: false });
    localStorage.setItem(SETTINGS_KEY, '{"sound":"yes"');
    expect(loadSettings()).toEqual({ sound: true, vibrate: true, foldToBake: true });
  });
});

describe('createPlayer', () => {
  const setup = () => {
    const sound = vi.fn();
    const vibrate = vi.fn();
    const player = createPlayer({ makeSound: () => sound, vibrate });
    return { sound, vibrate, player };
  };

  it('stays silent until the first touch, but still vibrates', () => {
    const { sound, vibrate, player } = setup();
    player.play('close', { sound: true, vibrate: true, foldToBake: true });
    expect(sound).not.toHaveBeenCalled();
    expect(vibrate).toHaveBeenCalledWith([40]);
  });

  it('plays sounds after unlock and respects the switches', () => {
    const { sound, vibrate, player } = setup();
    player.unlock();
    player.play('perfect', { sound: true, vibrate: false, foldToBake: true });
    expect(sound).toHaveBeenCalledWith('perfect');
    expect(vibrate).not.toHaveBeenCalled();
    player.play('sale', { sound: false, vibrate: false, foldToBake: true });
    expect(sound).toHaveBeenCalledTimes(1);
  });

  it('does not vibrate for quiet cues', () => {
    const { vibrate, player } = setup();
    player.play('customer', { sound: true, vibrate: true, foldToBake: true });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('keeps a background hum (sizzle, pouring) only while sound is on and unlocked', () => {
    const set = vi.fn();
    const player = createPlayer({
      makeSound: () => vi.fn(),
      makeHum: () => ({ set }),
      vibrate: vi.fn(),
    });
    const on = { sound: true, vibrate: true, foldToBake: true };
    player.hum('sizzle', 0.8, on);
    expect(set).not.toHaveBeenCalled(); // not unlocked yet
    player.unlock();
    player.hum('sizzle', 0.8, on);
    expect(set).toHaveBeenLastCalledWith('sizzle', 0.8);
    player.hum('sizzle', 0.8, { ...on, sound: false });
    expect(set).toHaveBeenLastCalledWith('sizzle', 0);
  });
});
