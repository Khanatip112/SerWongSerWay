import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  process.env.NODE_ENV = 'test';
  const { config } = await import('./src/config/index.js');

  return {
    test: {
      env: {
        NODE_ENV: 'test',
        TEST_DATABASE_URL: config.DATABASE_URL,
      },
      pool: 'forks',
      // Database-backed suites clean shared tables; running files serially keeps them isolated.
      fileParallelism: false,
    },
  };
});
