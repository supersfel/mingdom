import { describe, expect, it } from 'vitest';
import { guessDevice } from './device.ts';

const android =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

describe('guessDevice', () => {
  it('knows foldables by their model', () => {
    for (const model of [
      'SM-F966N',
      'SM-F956U',
      'Pixel Fold',
      'Pixel 9 Pro Fold',
      'V2303A Fold',
      'CPH2551',
    ])
      expect(guessDevice({ ua: android, touchPoints: 5, model })).toBe('foldable');
  });

  it('reads the model from an old-style user agent too', () => {
    const ua = 'Mozilla/5.0 (Linux; Android 14; SM-F946N Build/UP1A) AppleWebKit/537.36 Chrome/120';
    expect(guessDevice({ ua, touchPoints: 5 })).toBe('foldable');
  });

  it('knows iPhones, iPads and computers cannot fold', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15';
    expect(guessDevice({ ua: iphone, touchPoints: 5 })).toBe('plain');
    const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605';
    expect(guessDevice({ ua: ipad, touchPoints: 5 })).toBe('plain');
    expect(guessDevice({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', touchPoints: 0 })).toBe(
      'plain',
    );
  });

  it('a plain-looking Android phone (or a Flip) is unknown: better to ask', () => {
    expect(guessDevice({ ua: android, touchPoints: 5, model: 'SM-S928N' })).toBe('unknown');
    expect(guessDevice({ ua: android, touchPoints: 5, model: 'SM-F741N' })).toBe('unknown');
    expect(guessDevice({ ua: android, touchPoints: 5 })).toBe('unknown');
  });
});
