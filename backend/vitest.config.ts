import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./tests/globalSetup.ts'],
    // Tests use their own database file, never dev.db
    env: {
      DATABASE_URL: 'file:./test.db',
      JWT_SECRET: 'test-secret',
      NODE_ENV: 'test',
    },
    // SQLite is a single file, so run test files one at a time
    fileParallelism: false,
  },
});