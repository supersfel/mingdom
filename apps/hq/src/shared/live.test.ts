import { describe, expect, it } from 'vitest';
import { reelsLive, tripLive } from './live.ts';

const reel = (createdAt: string, thumb: string | null = 'https://x/t.jpg') => ({
  tag: createdAt,
  title: 't',
  format: 'card',
  seconds: 30,
  caption: '',
  credits: [],
  createdAt,
  video: 'v',
  thumb,
  page: 'p',
  sizeMb: 1,
});

describe('reelsLive', () => {
  it('counts today’s reels (Korean day) and requests, with up to 3 thumbnails', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    const live = reelsLive(
      {
        reels: [
          reel('2026-12-07T10:00:00Z'),
          reel('2026-12-07T09:00:00Z', null),
          reel('2026-12-07T08:00:00Z'),
          reel('2026-12-07T07:00:00Z'),
          reel('2026-12-05T07:00:00Z'),
        ],
        requests: [
          { number: 1, topic: '', format: 'auto', createdAt: '', making: true },
          { number: 2, topic: 'a', format: 'auto', createdAt: '', making: false },
        ],
      },
      now,
    );
    expect(live).toEqual({
      today: 4,
      perDay: null,
      line: '요청 1개 만드는 중 · 1개 대기',
      thumbs: ['https://x/t.jpg', 'https://x/t.jpg', 'https://x/t.jpg'],
    });
  });
  it('says what is coming when nothing is going on, without a daily count it does not know', () => {
    const live = reelsLive({ reels: [], requests: [] }, new Date());
    expect(live.line).toBe('매일 자동으로 새로 만들어요');
    expect(live.perDay).toBeNull();
  });
  it('tells the real daily plan (#646): short of it, then done for today', () => {
    const now = new Date('2026-12-19T03:00:00Z');
    const one = reelsLive({ reels: [reel('2026-12-18T23:11:00Z')], requests: [], perDay: 3 }, now);
    expect(one).toMatchObject({ today: 1, perDay: 3, line: '2개 더 올라갈 예정이에요' });
    const three = reelsLive(
      {
        reels: ['2026-12-18T23:00:00Z', '2026-12-19T01:00:00Z', '2026-12-19T02:00:00Z'].map((t) =>
          reel(t),
        ),
        requests: [],
        perDay: 3,
      },
      now,
    );
    expect(three.line).toBe('오늘 몫은 다 올렸어요');
  });
  it('ignores a broken daily count', () => {
    const live = reelsLive({ reels: [], requests: [], perDay: Number.NaN }, new Date());
    expect(live.perDay).toBeNull();
  });
});

describe('tripLive', () => {
  const trip = {
    title: '나고야 여행',
    subtitle: '나고야 · 게로 온천 4박 5일',
    days: [{ date: '2027-01-12' }, { date: '2027-01-16' }],
  };
  it('counts down to the next trip', () => {
    expect(tripLive(trip, '2026-12-07')).toEqual({
      title: '나고야 여행',
      line: '나고야 · 게로 온천 4박 5일',
      big: 'D-36',
      small: '출발까지',
    });
  });
  it('adds how much is packed before leaving (#349)', () => {
    expect(tripLive(trip, '2026-12-07', { done: 2, total: 12 })?.line).toBe(
      '나고야 · 게로 온천 4박 5일 · 준비물 2/12',
    );
    expect(tripLive(trip, '2026-12-07', { done: 12, total: 12 })?.line).toBe(
      '나고야 · 게로 온천 4박 5일 · 준비물 다 챙겼어요',
    );
    expect(tripLive(trip, '2026-12-07', { done: 0, total: 0 })?.line).toBe(trip.subtitle);
    expect(tripLive(trip, '2027-01-13', { done: 2, total: 12 })?.line).toBe(trip.subtitle);
  });
  it('shows what is now or next while travelling (#379)', () => {
    const next = { label: '다음' as const, time: '13:00', title: '나고야성' };
    expect(tripLive(trip, '2027-01-13', undefined, next)?.line).toBe('다음 · 13:00 나고야성');
    expect(tripLive(trip, '2027-01-13', undefined, null)?.line).toBe('오늘 일정 끝, 푹 쉬어요');
    expect(tripLive(trip, '2027-01-13')?.line).toBe(trip.subtitle);
  });
  it('shows the day number while travelling, and nothing after', () => {
    expect(tripLive(trip, '2027-01-13')?.big).toBe('2일째');
    expect(tripLive(trip, '2027-01-20')).toBeNull();
  });
});
