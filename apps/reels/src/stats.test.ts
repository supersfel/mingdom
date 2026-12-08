import { describe, expect, it } from 'vitest';
import { parseStatsArgs, readStats, withStats } from './stats.ts';

const body = `제목\n\n#논쟁\n\n<!-- reel {"format":"card","seconds":27.5} -->\n`;

describe('view counts kept on the reel’s release (#321: no database)', () => {
  it('adds a hidden stats line and reads it back', () => {
    const b = withStats(body, { youtube: 1200, tiktok: 30 }, '2026-12-09');
    expect(b).toContain('<!-- reel {"format":"card","seconds":27.5} -->');
    expect(readStats(b)).toEqual({ youtube: 1200, tiktok: 30, at: '2026-12-09' });
  });

  it('replaces older numbers and keeps apps it was not told about', () => {
    const once = withStats(body, { youtube: 100, instagram: 50 }, '2026-12-09');
    const twice = withStats(once, { youtube: 900 }, '2026-12-10');
    expect(readStats(twice)).toEqual({ youtube: 900, instagram: 50, at: '2026-12-10' });
    expect(twice.match(/reel-stats/g)).toHaveLength(1);
  });

  it('reads "youtube=1200 tiktok=1.2만" style arguments and refuses nonsense', () => {
    expect(parseStatsArgs(['youtube=1200', 'tiktok=1.2만', 'instagram=3.4k'])).toEqual({
      youtube: 1200,
      tiktok: 12000,
      instagram: 3400,
    });
    expect(() => parseStatsArgs(['myspace=1'])).toThrow(/플랫폼/);
    expect(() => parseStatsArgs(['youtube=-3'])).toThrow(/숫자/);
  });
});
