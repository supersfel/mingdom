import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const API_PORT = Number(process.env.HQ_API_PORT ?? 8787);

export default defineConfig({
  plugins: [react()],
  root: 'src/web',
  publicDir: '../../public',
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': `http://127.0.0.1:${API_PORT}`,
    },
  },
  test: {
    root: '.',
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test-setup.ts'],
    // Above the 5s findBy/waitFor limit (test-setup.ts), so a slow wait fails with its own message.
    testTimeout: 15000,
  },
});
