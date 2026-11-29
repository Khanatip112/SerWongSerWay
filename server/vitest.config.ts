import { defineConfig } from 'vitest/config';

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('TEST_DATABASE_URL must be set before running server tests; refusing database fallback.');
}

process.env.NODE_ENV = 'test';

export default defineConfig({
  test: {
    pool: 'forks',
    // Database-backed suites clean shared tables; running files serially keeps them isolated.
    fileParallelism: false,
  },
});
