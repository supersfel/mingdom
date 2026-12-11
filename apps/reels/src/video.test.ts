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

describe('titleFontSize (제목이 글 패널을 덮던 버그, 2026-12-11)', () => {
  it('keeps a short title big and shrinks a long one so it fits the title bar', async () => {
    const { titleFontSize } = await import('./video.ts');
    expect(titleFontSize('생굴 먹고 탈 났는데 내 탓이래요', 920)).toBeLessThanOrEqual(68);
    const long = titleFontSize('동네 모임 한 번 나갔는데 알림 300개', 920);
    // Two lines at most: 2 × 1.15 × size + the site badge (60) must stay under the 190px bar.
    expect(2 * 1.15 * long + 60).toBeLessThanOrEqual(190);
    expect(titleFontSize('짧은 제목', 920)).toBe(68);
  });
});
