import { describe, expect, it } from 'vitest';
import { slugify } from './slugify';

describe('slugify', () => {
  it('lowercases and joins words with hyphens', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('keeps Korean characters', () => {
    expect(slugify('민규의 왕국')).toBe('민규의-왕국');
  });

  it('strips characters that are unsafe in URLs', () => {
    expect(slugify('a/b?c#d<script>')).toBe('a-b-c-d-script');
  });

  it('collapses repeated separators and trims edges', () => {
    expect(slugify('  --foo   bar--  ')).toBe('foo-bar');
  });

  it('returns an empty string for input with no usable characters', () => {
    expect(slugify('!!!')).toBe('');
  });

  it('caps very long input to keep URLs bounded', () => {
    expect(slugify('a'.repeat(500)).length).toBe(80);
  });

  it('never cuts a character outside the BMP in half', () => {
    const slug = slugify('𠀀'.repeat(100));
    expect(slug.isWellFormed()).toBe(true);
    expect(Array.from(slug)).toHaveLength(80);
  });

  it('handles huge input quickly', () => {
    const huge = '가 '.repeat(1_000_000);
    const start = performance.now();
    expect(slugify(huge).length).toBeLessThanOrEqual(80);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
