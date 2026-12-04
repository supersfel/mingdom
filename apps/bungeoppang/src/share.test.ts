import { afterEach, describe, expect, it, vi } from 'vitest';
import { installHelp, shareApp } from './share.ts';

afterEach(() => vi.restoreAllMocks());

describe('shareApp', () => {
  it('opens the share sheet when the phone has one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    expect(await shareApp('https://x.test/', { share })).toBe('shared');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://x.test/' }));
  });

  it('copies the link when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareApp('https://x.test/', { clipboard: { writeText } })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://x.test/');
  });

  it('falls back to copying when sharing fails, but not when the user just cancels', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const broken = vi.fn().mockRejectedValue(new Error('nope'));
    expect(await shareApp('u', { share: broken, clipboard: { writeText } })).toBe('copied');
    const cancel = vi.fn().mockRejectedValue(new DOMException('x', 'AbortError'));
    expect(await shareApp('u', { share: cancel, clipboard: { writeText } })).toBe('cancelled');
  });

  it('says so when nothing works', async () => {
    expect(await shareApp('u', {})).toBe('failed');
  });
});

describe('installHelp', () => {
  it('tells an iPhone to use the share button', () => {
    expect(installHelp('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toMatch(
      /홈 화면/,
    );
  });
  it('tells others to use the browser menu', () => {
    expect(installHelp('Mozilla/5.0 (Linux; Android 15) Chrome/130')).toMatch(/메뉴/);
  });
});
