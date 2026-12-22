import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';

// Finish every motion animation at once in tests: exit animations otherwise keep the old
// screen mounted, and a slow CI machine stretched that past waitFor's deadline (#455).
MotionGlobalConfig.skipAnimations = true;

// Project screens are lazy chunks: their first import on a slow CI runner can take over the
// default 1s, so findBy/waitFor wait up to 5s (only failing tests ever wait that long, #714).
configure({ asyncUtilTimeout: 5000 });
