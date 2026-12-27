import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './test/postgres.ts',
    // * Test files share one database.
    fileParallelism: false,
    hookTimeout: 120_000,
  },
});
