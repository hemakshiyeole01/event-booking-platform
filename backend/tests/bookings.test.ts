import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { createAdmin, createEvent, createUser, futureDate, resetDatabase } from './helpers';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const book = (token: string, eventId: string, body: object) =>
  request(app).post(`/api/events/${eventId}/book`).set(auth(token)).send(body);

const cancel = (token: string, bookingId: string) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(auth(token));

const seatsLeft = async (eventId: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats;

beforeEach(resetDatabase);

describe('POST /api/events/:id/book', () => {
  it('requires login', async () => {
    const event = await createEvent();
    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });

    expect(res.status).toBe(401);
  });

  it('books tickets for the logged-in user and reduces available seats', async () => {
    const { user, token } = await createUser();
    const event = await createEvent({ totalSeats: 100, availableSeats: 100, ticketPriceMinor: 50000 });

    const res = await book(token, event.id, { tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      status: 'CONFIRMED',
      ticketPriceAtBookingMinor: 50000,
      totalPriceMinor: 100000,
      currencyCode: 'INR',
    });
    expect(res.body.bookedAt).toEqual(expect.any(String));
    expect(await seatsLeft(event.id)).toBe(98);
  });

  it('keeps the price from booking time even if the event price changes later', async () => {
    const { token } = await createUser();
    const event = await createEvent({ ticketPriceMinor: 50000 });

    const res = await book(token, event.id, { tickets: 3 });
    await prisma.event.update({ where: { id: event.id }, data: { ticketPriceMinor: 99900 } });

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(stored.ticketPriceAtBookingMinor).toBe(50000);
    expect(stored.totalPriceMinor).toBe(150000);
  });

  it('rejects zero, negative, fractional, text and missing ticket counts', async () => {
    const { token } = await createUser();
    const event = await createEvent();

    for (const body of [{ tickets: 0 }, { tickets: -2 }, { tickets: 1.5 }, { tickets: '2' }, {}]) {
      const res = await book(token, event.id, body);
      expect(res.status).toBe(400);
    }
    expect(await seatsLeft(event.id)).toBe(100);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects more tickets than the seats available and changes nothing', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 3 });

    const res = await book(token, event.id, { tickets: 4 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/seats/i);
    expect(await seatsLeft(event.id)).toBe(3);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('allows booking exactly the remaining seats', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 3 });

    const res = await book(token, event.id, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(await seatsLeft(event.id)).toBe(0);
  });

  it('rejects a sold-out event', async () => {
    const { token } = await createUser();
    const event = await createEvent({ availableSeats: 0 });

    const res = await book(token, event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/sold out/i);
  });

  it('rejects an event that has already started', async () => {
    const { token } = await createUser();
    const event = await createEvent({ dateTime: futureDate(-1) });

    const res = await book(token, event.id, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started/i);
    expect(await seatsLeft(event.id)).toBe(100);
    expect(await prisma.booking.count()).toBe(0);
  });

  it('returns 404 for an unknown or deleted event', async () => {
    const { token } = await createUser();
    const deleted = await createEvent({ isDeleted: true });

    const unknown = await book(token, 'does-not-exist', { tickets: 1 });
    const softDeleted = await book(token, deleted.id, { tickets: 1 });

    expect(unknown.status).toBe(404);
    expect(softDeleted.status).toBe(404);
  });

  it('never oversells when many bookings arrive at the same time', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 5, availableSeats: 5 });

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => book(token, event.id, { tickets: 1 })),
    );

    const statuses = responses.map((res) => res.status);
    expect(statuses.filter((status) => status === 201)).toHaveLength(5);
    expect(statuses.filter((status) => status === 400)).toHaveLength(3);
    expect(await seatsLeft(event.id)).toBe(0);

    const sold = await prisma.booking.aggregate({
      where: { eventId: event.id, status: 'CONFIRMED' },
      _sum: { tickets: true },
    });
    expect(sold._sum.tickets).toBe(5);
  });
});

describe('GET /api/bookings/me', () => {
  it('requires login', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it('returns an empty list for a user with no bookings', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/bookings/me').set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("returns only the logged-in user's bookings, newest first, with event details", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const first = await createEvent({ name: 'First Show' });
    const second = await createEvent({ name: 'Second Show' });

    const a1 = await book(alice.token, first.id, { tickets: 1 });
    const a2 = await book(alice.token, second.id, { tickets: 2 });
    await book(bob.token, first.id, { tickets: 1 });

    const res = await request(app).get('/api/bookings/me').set(auth(alice.token));

    expect(res.status).toBe(200);
    expect(res.body.map((booking: { id: string }) => booking.id)).toEqual([a2.body.id, a1.body.id]);
    expect(res.body[0].event).toMatchObject({ name: 'Second Show' });
  });

  it('keeps cancelled bookings, and bookings of events deleted later', async () => {
    const { token } = await createUser();
    const event = await createEvent({ name: 'Vanishing Show' });

    const booked = await book(token, event.id, { tickets: 1 });
    await cancel(token, booked.body.id);
    await prisma.event.update({ where: { id: event.id }, data: { isDeleted: true } });

    const res = await request(app).get('/api/bookings/me').set(auth(token));

    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ status: 'CANCELLED' });
    expect(res.body[0].event.name).toBe('Vanishing Show');
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('requires login', async () => {
    const res = await request(app).post('/api/bookings/some-id/cancel');
    expect(res.status).toBe(401);
  });

  it('cancels your own booking and restores the seats', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 10 });
    const booked = await book(token, event.id, { tickets: 4 });
    expect(await seatsLeft(event.id)).toBe(6);

    const res = await cancel(token, booked.body.id);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');
    expect(res.body.cancelledAt).toEqual(expect.any(String));
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('keeps the booking record after cancellation', async () => {
    const { token } = await createUser();
    const event = await createEvent();
    const booked = await book(token, event.id, { tickets: 2 });

    await cancel(token, booked.body.id);

    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.id } });
    expect(stored).toMatchObject({ status: 'CANCELLED', tickets: 2 });
  });

  it("rejects cancelling someone else's booking with 403, even for an admin", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const admin = await createAdmin();
    const event = await createEvent({ totalSeats: 10, availableSeats: 10 });
    const booked = await book(owner.token, event.id, { tickets: 2 });

    const byStranger = await cancel(stranger.token, booked.body.id);
    const byAdmin = await cancel(admin.token, booked.body.id);

    expect(byStranger.status).toBe(403);
    expect(byAdmin.status).toBe(403);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.id } });
    expect(stored.status).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(8);
  });

  it('rejects cancelling twice and restores seats only once', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 10 });
    const booked = await book(token, event.id, { tickets: 3 });

    const first = await cancel(token, booked.body.id);
    const second = await cancel(token, booked.body.id);

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('restores seats only once when two cancel requests arrive together', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 10 });
    const booked = await book(token, event.id, { tickets: 2 });

    const results = await Promise.all([cancel(token, booked.body.id), cancel(token, booked.body.id)]);

    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(await seatsLeft(event.id)).toBe(10);
  });

  it('rejects cancelling after the event has started', async () => {
    const { token } = await createUser();
    const event = await createEvent({ totalSeats: 10, availableSeats: 10 });
    const booked = await book(token, event.id, { tickets: 2 });
    await prisma.event.update({ where: { id: event.id }, data: { dateTime: futureDate(-1) } });

    const res = await cancel(token, booked.body.id);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started/i);
    const stored = await prisma.booking.findUniqueOrThrow({ where: { id: booked.body.id } });
    expect(stored.status).toBe('CONFIRMED');
    expect(await seatsLeft(event.id)).toBe(8);
  });

  it('returns 404 for an unknown booking', async () => {
    const { token } = await createUser();
    const res = await cancel(token, 'does-not-exist');

    expect(res.status).toBe(404);
  });
});