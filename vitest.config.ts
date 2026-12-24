import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'games/*/src/**/*.test.ts',
      'apps/*/{src,server,site}/**/*.test.ts',
      'tests/**/*.test.ts',
    ],
  },
});
