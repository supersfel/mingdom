import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Public page Google's consent screen links to as homepage and privacy policy (#421).
const html = readFileSync(new URL('../public/legal/reels.html', import.meta.url), 'utf8');

describe('mingdom-reels public notice (#421)', () => {
  it('says what the app does, which data it touches, where it is kept and how to revoke', () => {
    expect(html).toMatch(/<title>mingdom-reels/);
    expect(html).toMatch(/개인정보처리방침/);
    expect(html).toMatch(/youtube/i);
    expect(html).toMatch(/조회수/);
    expect(html).toContain('https://myaccount.google.com/permissions');
    expect(html).toMatch(/제3자|공유하지 않/);
  });
  it('stands alone: no scripts, no outside requests, no personal contact details', () => {
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(
      /(src|href)="http(?!s:\/\/(myaccount\.google\.com|github\.com\/supersfel\/mingdom|policies\.google\.com|www\.youtube\.com))/,
    );
    expect(html).not.toMatch(/@[a-z0-9-]+\.(com|net|kr)/i);
    expect(html).toContain('name="color-scheme"');
  });
});
