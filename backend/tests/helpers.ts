import bcrypt from 'bcryptjs';
import { signToken } from '../src/auth/auth.service';
import { prisma } from '../src/lib/prisma';

// Wipe all tables so every test starts from a clean database
export async function resetDatabase() {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}

let counter = 0;

// Creates a user directly in the DB and returns a ready-to-use token
export async function createUser(options: { role?: 'USER' | 'ADMIN'; email?: string } = {}) {
  counter += 1;
  const password = 'Password123';
  const user = await prisma.user.create({
    data: {
      name: `Test User ${counter}`,
      email: options.email ?? `user${counter}@example.com`,
      passwordHash: await bcrypt.hash(password, 4), // low cost keeps tests fast
      role: options.role ?? 'USER',
    },
  });
  return { user, password, token: signToken(user) };
}

export const createAdmin = () => createUser({ role: 'ADMIN' });