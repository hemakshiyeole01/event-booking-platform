import { it } from 'vitest';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { authenticate, requireAdmin } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { createAdmin, createUser, resetDatabase } from './helpers';

const validUser = { name: 'Asha Rao', email: 'asha@example.com', password: 'Password123' };

beforeEach(resetDatabase);

describe('POST /api/auth/register', () => {
  it('registers a user and returns a token without the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'USER' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('stores a hashed password, never the plain text', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: validUser.email } });
    expect(stored.passwordHash).not.toBe(validUser.password);
    expect(await bcrypt.compare(validUser.password, stored.passwordHash)).toBe(true);
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.status).toBe(409);
  });

  it('treats emails as case-insensitive', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, email: 'ASHA@Example.com' });

    expect(res.status).toBe(409);
  });

  it('never lets a public user choose the ADMIN role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, role: 'ADMIN' });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('USER');
  });

  it('rejects invalid input with 400 and field-level details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    const fields = res.body.details.map((d: { field: string }) => d.field).sort();
    expect(fields).toEqual(['email', 'name', 'password']);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const { user, password } = await createUser();
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.id).toBe(user.id);
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a wrong password with 401', async () => {
    const { user } = await createUser();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'WrongPassword1' });

    expect(res.status).toBe(401);
  });

  it('rejects an unknown email with the same 401 message', async () => {
    const { user } = await createUser();
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'WrongPassword1' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password123' });

    expect(unknownEmail.status).toBe(401);
    // Same message, so attackers cannot discover which emails are registered
    expect(unknownEmail.body.error).toBe(wrongPassword.body.error);
  });
});

describe('GET /api/auth/me (JWT protection)', () => {
  it('returns the current user for a valid token', async () => {
    const { user, token } = await createUser();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(user.id);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects an invalid token with 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('rejects an expired token with 401', async () => {
    const { user } = await createUser();
    const expired = jwt.sign({ role: 'USER' }, process.env.JWT_SECRET as string, {
      subject: user.id,
      expiresIn: -10,
    });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
  });
});

describe('role guard middleware', () => {
  // Tiny throwaway app so the guards are tested before real admin routes exist
  const guarded = express();
  guarded.get('/admin-only', authenticate, requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });
  guarded.use(errorHandler);

  it('blocks a missing token with 401', async () => {
    const res = await request(guarded).get('/admin-only');
    expect(res.status).toBe(401);
  });

  it('blocks a normal user with 403', async () => {
    const { token } = await createUser();
    const res = await request(guarded).get('/admin-only').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('lets an admin through', async () => {
    const { token } = await createAdmin();
    const res = await request(guarded).get('/admin-only').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
  });
});