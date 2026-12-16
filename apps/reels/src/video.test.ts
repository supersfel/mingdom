import { describe, expect, it } from 'vitest';
import { frames, hookLayout, hookLines, SAFE, VIDEO } from './video.ts';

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

describe('hookLayout (#556)', () => {
  const safeBottom = VIDEO.height - SAFE.bottom;
  const hooks = [
    '한 달째 집에서 말 안 하는 남편',
    '8년 연락 없던 동창이 청첩장 보낸 이유는 따로 있었다',
    '애 맡기고 혼자 여행 간 아내가 돌아온 날 집에서 벌어진 일 정리해 봄',
  ];
  it.each(hooks)('keeps drawing and hook inside the safe area: %s', (text) => {
    const l = hookLayout(text);
    expect(l.artTop).toBeGreaterThanOrEqual(SAFE.top);
    expect(l.hookTop).toBeGreaterThan(l.artTop + l.artHeight);
    expect(l.hookTop + l.hookHeight).toBeLessThanOrEqual(safeBottom);
  });
  it('centres the pair so no big gap is left below the hook', () => {
    const l = hookLayout(hooks[0]!);
    const above = l.artTop - SAFE.top;
    const below = safeBottom - (l.hookTop + l.hookHeight);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(2);
    expect(below).toBeLessThan(120);
  });
  it('draws bigger than before for a two-line hook and shrinks for a long one', () => {
    expect(hookLayout(hooks[0]!).artHeight).toBeGreaterThan(660);
    expect(hookLayout(hooks[2]!).artHeight).toBeLessThan(hookLayout(hooks[0]!).artHeight);
  });
  it('wraps word by word like the real renders', () => {
    expect(hooks.slice(0, 2).map(hookLines)).toEqual([2, 3]);
    expect(hookLines('짧은 훅')).toBe(1);
  });
  it('estimates two lines for the 12/16 hook', () => {
    expect(hookLayout(hooks[0]!).hookHeight).toBeCloseTo(2 * 124 * 1.15, 0);
  });
});
