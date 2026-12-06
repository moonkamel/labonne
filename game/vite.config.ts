import { defineConfig } from 'vite';

export default defineConfig({
  base: '/labonne/',
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'] },
} as any);
