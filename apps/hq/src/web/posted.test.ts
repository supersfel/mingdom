import { describe, expect, it } from 'vitest';
import { markPosted, readPosted } from './posted.ts';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('which apps a reel was posted to, on this phone (#338)', () => {
  it('remembers each app once, in the usual order', () => {
    const s = memory();
    markPosted('reels/a', 'tiktok', s);
    markPosted('reels/a', 'youtube', s);
    markPosted('reels/a', 'youtube', s);
    expect(readPosted('reels/a', s)).toEqual(['youtube', 'tiktok']);
    expect(readPosted('reels/b', s)).toEqual([]);
  });

  it('shrugs off broken saved data', () => {
    const s = memory();
    s.setItem('mingdom.reels.posted', '{nope');
    expect(readPosted('reels/a', s)).toEqual([]);
    s.setItem('mingdom.reels.posted', JSON.stringify({ 'reels/a': ['youtube', 'myspace'] }));
    expect(readPosted('reels/a', s)).toEqual(['youtube']);
  });

  it('keeps only the latest 60 reels', () => {
    const s = memory();
    for (let i = 0; i < 70; i++) markPosted(`reels/${i}`, 'youtube', s);
    expect(readPosted('reels/0', s)).toEqual([]);
    expect(readPosted('reels/69', s)).toEqual(['youtube']);
  });
});
