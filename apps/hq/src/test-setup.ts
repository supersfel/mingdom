import '@testing-library/jest-dom/vitest';
import { MotionGlobalConfig } from 'motion/react';

// Finish every motion animation at once in tests: exit animations otherwise keep the old
// screen mounted, and a slow CI machine stretched that past waitFor's deadline (#455).
MotionGlobalConfig.skipAnimations = true;
