import { describe, expect, it } from 'vitest';
import { parseProjectCard } from './project-card.ts';

describe('parseProjectCard', () => {
  it('reads frontmatter and the first paragraph as summary', () => {
    const text = [
      '---',
      'name: 관리 대시보드',
      'status: 개발 # 기획 | 개발 | 운영 | 중단',
      'url: https://hq.example.dev',
      '---',
      '',
      '# hq',
      '',
      'mingdom 진행 상황을 한눈에 보는 대시보드.',
      '',
      '## 현황',
    ].join('\n');

    expect(parseProjectCard('hq', text)).toEqual({
      slug: 'hq',
      name: '관리 대시보드',
      status: '개발',
      url: 'https://hq.example.dev',
      icon: '관',
      summary: 'mingdom 진행 상황을 한눈에 보는 대시보드.',
    });
  });

  it('falls back to sensible defaults when frontmatter is missing', () => {
    expect(parseProjectCard('web', '# web\n')).toEqual({
      slug: 'web',
      name: 'web',
      status: '기획',
      url: null,
      icon: 'w',
      summary: '',
    });
  });

  it('treats an empty url as no url and skips HTML comments', () => {
    const text = '---\nurl:\n---\n# a\n\n<!-- 한 줄 소개 -->\n\n실제 소개';
    const card = parseProjectCard('a', text);
    expect(card.url).toBeNull();
    expect(card.summary).toBe('실제 소개');
  });

  it('only accepts http(s) urls', () => {
    const card = parseProjectCard('a', '---\nurl: javascript:alert(1)\n---\n');
    expect(card.url).toBeNull();
  });

  it('handles CRLF line endings', () => {
    const card = parseProjectCard('a', '---\r\nname: A\r\n---\r\n# A\r\n\r\nhello\r\n');
    expect(card.name).toBe('A');
    expect(card.summary).toBe('hello');
  });

  it('reads an app icon, or uses the first letter of the name', () => {
    const card = (front: string) => parseProjectCard('b', `---\n${front}\n---\n`);
    expect(card('name: 붕어빵 가게\nicon: 🐟').icon).toBe('🐟');
    expect(card('name: 붕어빵 가게').icon).toBe('붕');
  });

  it('keeps the icon to one short symbol', () => {
    const card = (front: string) => parseProjectCard('b', `---\n${front}\n---\n`);
    expect(card('name: A\nicon: <script>alert(1)</script>').icon).toBe('<');
    expect(card('name: A\nicon: 👩‍💻 extra').icon).toBe('👩‍💻');
    // The template leaves only a comment: fall back to the name.
    expect(card('name: A\nicon: # 이모지 하나').icon).toBe('A');
  });
});
