import bcrypt from 'bcryptjs';
import { signToken } from '../src/auth/auth.service';
import { prisma } from '../src/lib/prisma';
import { Prisma } from '@prisma/client';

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

export const futureDate = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

// Creates an event directly in the DB (bypasses the API) with sensible defaults
export async function createEvent(overrides: Partial<Prisma.EventUncheckedCreateInput> = {}) {
  counter += 1;
  return prisma.event.create({
    data: {
      eventCode: `TEST-${counter}`,
      name: `Test Event ${counter}`,
      description: 'A test event used by the automated tests.',
      venue: 'Test Venue, Mumbai',
      category: 'concert',
      dateTime: futureDate(7),
      ticketPriceMinor: 50000,
      totalSeats: 100,
      availableSeats: 100,
      ...overrides,
    },
  });
}