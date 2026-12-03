import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// jsdom has no vibration; most phones do (tests that need an iPhone remove it).
navigator.vibrate = () => true;

// Weather follows the real date; keep every test on a plain sunny day unless it asks for the real thing.
vi.mock('./game/weather.ts', async (importActual) => {
  const actual = await importActual<typeof import('./game/weather.ts')>();
  return { ...actual, weatherOf: () => actual.WEATHERS[0]! };
});
