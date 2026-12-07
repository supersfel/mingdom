import { describe, expect, it } from 'vitest';
import { allowed } from './robots.ts';

const CLIEN = `
User-agent: *
Allow:/service/board/
Disallow:/service/board/sold/
Disallow:/service/recommend
Disallow: /*?*

User-agent: ClaudeBot
User-agent: GPTBot
Disallow: /
`;

describe('allowed', () => {
  it('follows the * group with the longest matching rule', () => {
    expect(allowed(CLIEN, '/service/board/park')).toBe(true);
    expect(allowed(CLIEN, '/service/board/sold/1')).toBe(false);
    expect(allowed(CLIEN, '/service/recommend')).toBe(false);
  });
  it('treats * in a rule as a wildcard', () => {
    expect(allowed(CLIEN, '/list?code=1')).toBe(false);
  });
  it('allows everything when there are no rules', () => {
    expect(allowed('', '/anything')).toBe(true);
  });
  it('also obeys rules for Claude-User (a fetch made for a person, which is what this is)', () => {
    const site = `User-agent: *\nAllow: /\n\nUser-agent: Claude-User\nDisallow: /hot\n`;
    expect(allowed(site, '/hot')).toBe(false);
    expect(allowed(site, '/best')).toBe(true);
  });
  it('does not treat a training-crawler block (ClaudeBot) as a block on reading titles', () => {
    expect(allowed(CLIEN, '/service/board/park')).toBe(true);
  });
  it('supports $ as end of path', () => {
    expect(allowed('User-agent: *\nDisallow: /*.php$', '/hot.php')).toBe(false);
    expect(allowed('User-agent: *\nDisallow: /*.php$', '/hot.php?x')).toBe(true);
  });
});
