import { getConfig } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { describe, expect, it } from 'vitest';

describe('test setup', () => {
  // Exit animations (AnimatePresence mode="wait") keep the old screen mounted for a while;
  // on a busy CI machine that ran past waitFor's 1s deadline and failed main (#455).
  it('skips motion animations so screen changes never race the clock', () => {
    expect(MotionGlobalConfig.skipAnimations).toBe(true);
  });

  // Project screens (trips, reels) are lazy chunks; the first import on a slow CI runner took
  // over 1s and findBy/waitFor gave up while the old screen was still up (#714).
  it('gives findBy/waitFor enough time for a lazy screen to load on a slow machine', () => {
    expect(getConfig().asyncUtilTimeout).toBeGreaterThanOrEqual(5000);
  });
});
