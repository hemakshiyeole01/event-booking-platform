import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Only the TypeScript tests; compiled copies in dist/ must never run
    include: ['tests/**/*.test.ts'],
    globalSetup: ['./tests/globalSetup.ts'],
    // Tests use their own database file, never dev.db
    env: {
      DATABASE_URL: 'file:./test.db',
      JWT_SECRET: 'test-secret',
      NODE_ENV: 'test',
    },
    // SQLite is a single file, so run test files one at a time
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts'], // just starts the HTTP server
      reporter: ['text', 'html'],
    },
  },
});