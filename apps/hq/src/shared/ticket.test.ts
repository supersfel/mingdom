import { describe, expect, it } from 'vitest';
import { ticketIcon, ticketTitle, ticketTone } from './ticket.ts';

describe('ticketTitle', () => {
  it('drops a short "area:" prefix, since the icon already says where it belongs', () => {
    expect(ticketTitle('붕어빵: 게임 시작 광고 (하루 한 번)')).toBe('게임 시작 광고 (하루 한 번)');
    expect(ticketTitle('대시보드：화면 테마 고르기')).toBe('화면 테마 고르기');
  });

  it('keeps titles without a prefix, long prefixes, and a colon with nothing after it', () => {
    expect(ticketTitle('카카오 알림')).toBe('카카오 알림');
    expect(ticketTitle('이건 아주 길고 긴 문장인데 중간에: 콜론')).toBe(
      '이건 아주 길고 긴 문장인데 중간에: 콜론',
    );
    expect(ticketTitle('메모:')).toBe('메모:');
  });
});

describe('ticketIcon', () => {
  const projects = [{ slug: 'bungeoppang', icon: '🐟' }];
  it("uses the app's own icon, then a tool for repo work, then a pin", () => {
    expect(ticketIcon('app:bungeoppang', projects)).toBe('🐟');
    expect(ticketIcon('app:unknown', projects)).toBe('📌');
    expect(ticketIcon('area:repo', projects)).toBe('🛠️');
    expect(ticketIcon('etc', projects)).toBe('📌');
  });
});

describe('ticketTone', () => {
  it('gives each category a stable soft color', () => {
    expect(ticketTone('app:hq')).toBe(ticketTone('app:hq'));
    expect(['blue', 'purple', 'green']).toContain(ticketTone('app:bungeoppang'));
  });
});
