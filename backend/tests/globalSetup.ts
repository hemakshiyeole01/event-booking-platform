import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';

const testDbPath = path.resolve('prisma/test.db');

// Runs once before all tests: start from a fresh, fully migrated test database
export default function setup() {
  for (const file of [testDbPath, `${testDbPath}-journal`]) {
    rmSync(file, { force: true });
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
  });
}