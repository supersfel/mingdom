import { describe, expect, it } from 'vitest';
import { frames, SAFE, VIDEO } from './video.ts';

describe('video basics', () => {
  it('is vertical full HD at 30 fps', () => {
    expect(VIDEO.width / VIDEO.height).toBeCloseTo(9 / 16);
    expect(VIDEO.fps).toBe(30);
  });
  it('turns seconds into whole frames, never negative', () => {
    expect(frames(1)).toBe(30);
    expect(frames(1.51)).toBe(45);
    expect(frames(-2)).toBe(0);
  });
  it('leaves a usable middle after the safe margins', () => {
    expect(VIDEO.width - SAFE.left - SAFE.right).toBeGreaterThan(800);
    expect(VIDEO.height - SAFE.top - SAFE.bottom).toBeGreaterThan(1200);
  });
});
