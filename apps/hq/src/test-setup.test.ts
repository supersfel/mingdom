import { MotionGlobalConfig } from 'motion/react';
import { describe, expect, it } from 'vitest';

describe('test setup', () => {
  // Exit animations (AnimatePresence mode="wait") keep the old screen mounted for a while;
  // on a busy CI machine that ran past waitFor's 1s deadline and failed main (#455).
  it('skips motion animations so screen changes never race the clock', () => {
    expect(MotionGlobalConfig.skipAnimations).toBe(true);
  });
});
