import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../lib/env';
import { AppError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { LoginInput, RegisterInput } from './auth.schema';

export type Role = 'USER' | 'ADMIN';
export interface AuthUser {
  id: string;
  role: Role;
}

const BCRYPT_ROUNDS = 10;

// Only these fields ever leave the server, never passwordHash
function toPublicUser(user: { id: string; name: string; email: string; role: string }) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function signToken(user: { id: string; role: string }): string {
  return jwt.sign({ role: user.role }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): AuthUser {
  try {
    const payload = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
    return { id: payload.sub as string, role: payload.role as Role };
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }
}

export async function register(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    // role is not passed, so the database default (USER) always applies
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash },
    });
    return { user: toPublicUser(user), token: signToken(user) };
  } catch (error) {
    // The unique index on email is the real guard, even against simultaneous sign-ups
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'An account with this email already exists');
    }
    throw error;
  }
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordMatches = user ? await bcrypt.compare(input.password, user.passwordHash) : false;

  // One message for both cases so emails cannot be probed
  if (!user || !passwordMatches) {
    throw new AppError(401, 'Invalid email or password');
  }
  return { user: toPublicUser(user), token: signToken(user) };
}

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(401, 'User no longer exists');
  return toPublicUser(user);
}