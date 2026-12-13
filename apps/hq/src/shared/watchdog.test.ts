import { describe, expect, it } from 'vitest';
import { LOOP_MAX_H, REELS_MAX_H, watchdog } from './watchdog.ts';

const now = new Date('2026-12-14T12:00:00Z');
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

describe('watchdog (#444: the loop must not silently stop)', () => {
  it('is quiet while the loop and reels keep going', () => {
    expect(watchdog({ now, lastLogAt: hoursAgo(2), lastReelAt: hoursAgo(5) })).toEqual([]);
  });

  it('flags a loop that has not written its log for too long', () => {
    expect(LOOP_MAX_H).toBe(7);
    const p = watchdog({ now, lastLogAt: hoursAgo(9), lastReelAt: hoursAgo(1) });
    expect(p).toEqual([
      '자동 루프(autopilot)가 9시간째 일지(#442)를 안 남겼어요. PC나 Claude 앱이 꺼졌을 수 있어요.',
    ]);
  });

  it('flags reels that stopped coming, allowing the overnight gap', () => {
    expect(REELS_MAX_H).toBe(15);
    expect(watchdog({ now, lastLogAt: hoursAgo(1), lastReelAt: hoursAgo(14) })).toEqual([]);
    expect(watchdog({ now, lastLogAt: hoursAgo(1), lastReelAt: hoursAgo(20) })).toEqual([
      '릴스가 20시간째 안 나왔어요. 자동 실행(클라우드·PC)을 확인해야 해요.',
    ]);
  });

  it('treats missing data as stopped', () => {
    expect(watchdog({ now, lastLogAt: null, lastReelAt: null })).toHaveLength(2);
  });
});
