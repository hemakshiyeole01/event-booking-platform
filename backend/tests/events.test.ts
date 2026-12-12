import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { createAdmin, createEvent, createUser, futureDate, resetDatabase } from './helpers';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const ids = (body: { id: string }[]) => body.map((event) => event.id);

const newEventPayload = (overrides = {}) => ({
  eventCode: 'NCPA-001',
  name: 'Symphony Under the Stars',
  description: 'An evening of orchestral classics.',
  venue: 'NCPA, Mumbai',
  category: 'concert',
  dateTime: futureDate(30).toISOString(),
  ticketPriceMinor: 150000,
  totalSeats: 200,
  ...overrides,
});

beforeEach(resetDatabase);

describe('POST /api/events', () => {
  it('lets an admin create an event with all seats available', async () => {
    const { token } = await createAdmin();
    const res = await request(app).post('/api/events').set(auth(token)).send(newEventPayload());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventCode: 'NCPA-001',
      name: 'Symphony Under the Stars',
      category: 'concert',
      ticketPriceMinor: 150000,
      currencyCode: 'INR',
      totalSeats: 200,
      availableSeats: 200,
    });
    expect(res.body.id).toEqual(expect.any(String));
  });

  it('normalises the event code to upper case', async () => {
    const { token } = await createAdmin();
    const res = await request(app)
      .post('/api/events')
      .set(auth(token))
      .send(newEventPayload({ eventCode: 'ncpa-001' }));

    expect(res.status).toBe(201);
    expect(res.body.eventCode).toBe('NCPA-001');
  });

  it('rejects a normal user with 403', async () => {
    const { token } = await createUser();
    const res = await request(app).post('/api/events').set(auth(token)).send(newEventPayload());

    expect(res.status).toBe(403);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(app).post('/api/events').send(newEventPayload());
    expect(res.status).toBe(401);
  });

  it('rejects a duplicate event code with a clear 409 error', async () => {
    const { token } = await createAdmin();
    await createEvent({ eventCode: 'NCPA-001' });

    const res = await request(app).post('/api/events').set(auth(token)).send(newEventPayload());

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/event code/i);
    expect(await prisma.event.count()).toBe(1);
  });

  it('treats event codes as case-insensitive', async () => {
    const { token } = await createAdmin();
    await createEvent({ eventCode: 'NCPA-001' });

    const res = await request(app)
      .post('/api/events')
      .set(auth(token))
      .send(newEventPayload({ eventCode: 'ncpa-001' }));

    expect(res.status).toBe(409);
  });

  it('rejects invalid input with 400 and field-level details', async () => {
    const { token } = await createAdmin();
    const res = await request(app)
      .post('/api/events')
      .set(auth(token))
      .send(
        newEventPayload({
          eventCode: '!!',
          name: 'x',
          category: 'cooking',
          ticketPriceMinor: -5,
          totalSeats: 0,
        }),
      );

    expect(res.status).toBe(400);
    const fields = res.body.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(
      expect.arrayContaining(['eventCode', 'name', 'category', 'ticketPriceMinor', 'totalSeats']),
    );
  });

  it('rejects a fractional seat count', async () => {
    const { token } = await createAdmin();
    const res = await request(app)
      .post('/api/events')
      .set(auth(token))
      .send(newEventPayload({ totalSeats: 10.5 }));

    expect(res.status).toBe(400);
  });

  it('allows admins to record an event in the past', async () => {
    const { token } = await createAdmin();
    const res = await request(app)
      .post('/api/events')
      .set(auth(token))
      .send(newEventPayload({ dateTime: futureDate(-10).toISOString() }));

    expect(res.status).toBe(201);
  });
});

describe('GET /api/events', () => {
  it('requires login', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('lists only upcoming events, soonest first', async () => {
    const { token } = await createUser();
    const later = await createEvent({ dateTime: futureDate(20) });
    const sooner = await createEvent({ dateTime: futureDate(5) });
    await createEvent({ dateTime: futureDate(-3) }); // already happened
    await createEvent({ dateTime: futureDate(8), isDeleted: true }); // soft-deleted

    const res = await request(app).get('/api/events').set(auth(token));

    expect(res.status).toBe(200);
    expect(ids(res.body)).toEqual([sooner.id, later.id]);
  });

  it('keeps sold-out events in the list', async () => {
    const { token } = await createUser();
    const soldOut = await createEvent({ availableSeats: 0 });

    const res = await request(app).get('/api/events').set(auth(token));

    expect(ids(res.body)).toContain(soldOut.id);
  });

  it('includes past events for admins who ask for them', async () => {
    const { token } = await createAdmin();
    const past = await createEvent({ dateTime: futureDate(-3) });
    const upcoming = await createEvent({ dateTime: futureDate(3) });

    const res = await request(app).get('/api/events').query({ includePast: 'true' }).set(auth(token));

    expect(ids(res.body)).toEqual([past.id, upcoming.id]);
  });

  it('ignores includePast for normal users', async () => {
    const { token } = await createUser();
    await createEvent({ dateTime: futureDate(-3) });
    const upcoming = await createEvent({ dateTime: futureDate(3) });

    const res = await request(app).get('/api/events').query({ includePast: 'true' }).set(auth(token));

    expect(ids(res.body)).toEqual([upcoming.id]);
  });
});

describe('GET /api/events/:id', () => {
  it('requires login', async () => {
    const event = await createEvent();
    const res = await request(app).get(`/api/events/${event.id}`);
    expect(res.status).toBe(401);
  });

  it('returns the event', async () => {
    const { token } = await createUser();
    const event = await createEvent({ name: 'Hamlet' });

    const res = await request(app).get(`/api/events/${event.id}`).set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: event.id, name: 'Hamlet' });
  });

  it('still returns events that have already happened', async () => {
    const { token } = await createUser();
    const past = await createEvent({ dateTime: futureDate(-5) });

    const res = await request(app).get(`/api/events/${past.id}`).set(auth(token));

    expect(res.status).toBe(200);
  });

  it('returns 404 for an unknown id', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/events/does-not-exist').set(auth(token));

    expect(res.status).toBe(404);
  });

  it('returns 404 for a soft-deleted event', async () => {
    const { token } = await createUser();
    const deleted = await createEvent({ isDeleted: true });

    const res = await request(app).get(`/api/events/${deleted.id}`).set(auth(token));

    expect(res.status).toBe(404);
  });
});

describe('GET /api/events/search', () => {
  let symphony: Awaited<ReturnType<typeof createEvent>>;
  let hamlet: Awaited<ReturnType<typeof createEvent>>;
  let summit: Awaited<ReturnType<typeof createEvent>>;
  let oldConcert: Awaited<ReturnType<typeof createEvent>>;
  let token: string;

  beforeEach(async () => {
    token = (await createUser()).token;
    symphony = await createEvent({
      name: 'Symphony Under the Stars',
      venue: 'NCPA, Mumbai',
      category: 'concert',
      ticketPriceMinor: 150000,
      dateTime: futureDate(10),
    });
    hamlet = await createEvent({
      name: 'Hamlet',
      venue: 'Prithvi Theatre, Mumbai',
      category: 'theatre',
      ticketPriceMinor: 80000,
      dateTime: futureDate(20),
    });
    summit = await createEvent({
      name: 'India Tech Summit',
      venue: 'Bangalore International Centre',
      category: 'conference',
      ticketPriceMinor: 500000,
      dateTime: futureDate(40),
    });
    oldConcert = await createEvent({ name: 'Old Concert', dateTime: futureDate(-5) });
  });

  const search = (params: Record<string, string>) =>
    request(app).get('/api/events/search').query(params).set(auth(token));

  it('requires login', async () => {
    const res = await request(app).get('/api/events/search');
    expect(res.status).toBe(401);
  });

  it('searches by name, ignoring case and matching part of the name', async () => {
    const res = await search({ name: 'symphony' });
    expect(ids(res.body)).toEqual([symphony.id]);
  });

  it('searches by venue', async () => {
    const res = await search({ venue: 'mumbai' });
    expect(ids(res.body)).toEqual([symphony.id, hamlet.id]);
  });

  it('searches by category', async () => {
    const res = await search({ category: 'theatre' });
    expect(ids(res.body)).toEqual([hamlet.id]);
  });

  it('searches by date range', async () => {
    const res = await search({
      startDate: futureDate(15).toISOString(),
      endDate: futureDate(30).toISOString(),
    });
    expect(ids(res.body)).toEqual([hamlet.id]);
  });

  it('treats a date-only endDate as the whole day', async () => {
    const day = hamlet.dateTime.toISOString().slice(0, 10);
    const res = await search({ startDate: day, endDate: day });
    expect(ids(res.body)).toEqual([hamlet.id]);
  });

  it('searches by price range (paise)', async () => {
    const res = await search({ minPrice: '100000', maxPrice: '200000' });
    expect(ids(res.body)).toEqual([symphony.id]);
  });

  it('combines filters', async () => {
    const res = await search({ venue: 'mumbai', category: 'concert' });
    expect(ids(res.body)).toEqual([symphony.id]);
  });

  it('hides past events unless the date range asks for them', async () => {
    const byDefault = await search({ name: 'Old' });
    expect(byDefault.body).toEqual([]);

    const withRange = await search({ name: 'Old', startDate: futureDate(-10).toISOString() });
    expect(ids(withRange.body)).toEqual([oldConcert.id]);
  });

  it('returns an empty list when nothing matches', async () => {
    const res = await search({ name: 'zzz-no-match' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('rejects invalid filters with 400', async () => {
    const badRange = await search({ minPrice: '500', maxPrice: '100' });
    const badCategory = await search({ category: 'bogus' });
    const badDate = await search({ startDate: 'not-a-date' });

    expect(badRange.status).toBe(400);
    expect(badCategory.status).toBe(400);
    expect(badDate.status).toBe(400);
    expect(summit.id).toEqual(expect.any(String)); // keeps the fixture referenced
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update details and keeps the fields that were not sent', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ venue: 'Original Venue' });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(token))
      .send({ name: 'Renamed Event', ticketPriceMinor: 99900 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: 'Renamed Event',
      ticketPriceMinor: 99900,
      venue: 'Original Venue',
    });
  });

  it('accepts an event keeping its own code', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ eventCode: 'KEEP-1' });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(token))
      .send({ eventCode: 'keep-1', name: 'Same Code Rename' });

    expect(res.status).toBe(200);
  });

  it('rejects a code that belongs to another event with 409', async () => {
    const { token } = await createAdmin();
    await createEvent({ eventCode: 'TAKEN-1' });
    const other = await createEvent({ eventCode: 'OTHER-1' });

    const res = await request(app)
      .put(`/api/events/${other.id}`)
      .set(auth(token))
      .send({ eventCode: 'taken-1' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/event code/i);
  });

  it('adds new seats to availability when total seats grow', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ totalSeats: 100, availableSeats: 90 });

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(token))
      .send({ totalSeats: 150 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ totalSeats: 150, availableSeats: 140 });
  });

  it('refuses to cut total seats below the seats already booked', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ totalSeats: 100, availableSeats: 40 }); // 60 booked

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(token))
      .send({ totalSeats: 50 });

    expect(res.status).toBe(400);
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored).toMatchObject({ totalSeats: 100, availableSeats: 40 });
  });

  it('rejects an empty update with 400', async () => {
    const { token } = await createAdmin();
    const event = await createEvent();

    const res = await request(app).put(`/api/events/${event.id}`).set(auth(token)).send({});

    expect(res.status).toBe(400);
  });

  it('rejects a normal user with 403', async () => {
    const { token } = await createUser();
    const event = await createEvent();

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(token))
      .send({ name: 'Hacked Name' });

    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    const { token } = await createAdmin();
    const res = await request(app)
      .put('/api/events/does-not-exist')
      .set(auth(token))
      .send({ name: 'Nothing Here' });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/events/:id', () => {
  it('soft-deletes: the row stays in the database but disappears from the API', async () => {
    const { token } = await createAdmin();
    const event = await createEvent();

    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(token));

    expect(res.status).toBe(204);
    const stored = await prisma.event.findUnique({ where: { id: event.id } });
    expect(stored?.isDeleted).toBe(true);

    const detail = await request(app).get(`/api/events/${event.id}`).set(auth(token));
    expect(detail.status).toBe(404);
    const list = await request(app).get('/api/events').set(auth(token));
    expect(ids(list.body)).not.toContain(event.id);
  });

  it('rejects a normal user with 403', async () => {
    const { token } = await createUser();
    const event = await createEvent();

    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(token));

    expect(res.status).toBe(403);
    expect((await prisma.event.findUnique({ where: { id: event.id } }))?.isDeleted).toBe(false);
  });

  it('returns 404 for an unknown event', async () => {
    const { token } = await createAdmin();
    const res = await request(app).delete('/api/events/does-not-exist').set(auth(token));

    expect(res.status).toBe(404);
  });

  it('returns 404 when the event is already deleted', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ isDeleted: true });

    const res = await request(app).delete(`/api/events/${event.id}`).set(auth(token));

    expect(res.status).toBe(404);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('adds seats to both total and available', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ totalSeats: 100, availableSeats: 100 });

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(token))
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ totalSeats: 150, availableSeats: 150 });
  });

  it('re-opens a sold-out event', async () => {
    const { token } = await createAdmin();
    const event = await createEvent({ totalSeats: 100, availableSeats: 0 });

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(token))
      .send({ seats: 50 });

    expect(res.body).toMatchObject({ totalSeats: 150, availableSeats: 50 });
  });

  it('rejects zero, negative, fractional and missing seat counts', async () => {
    const { token } = await createAdmin();
    const event = await createEvent();

    for (const body of [{ seats: 0 }, { seats: -5 }, { seats: 2.5 }, {}]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set(auth(token))
        .send(body);
      expect(res.status).toBe(400);
    }
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.totalSeats).toBe(100);
  });

  it('rejects a normal user with 403', async () => {
    const { token } = await createUser();
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(token))
      .send({ seats: 10 });

    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    const { token } = await createAdmin();
    const res = await request(app)
      .post('/api/events/does-not-exist/add-seats')
      .set(auth(token))
      .send({ seats: 10 });

    expect(res.status).toBe(404);
  });
});

describe('GET /api/events/stats', () => {
  it('returns totals calculated from the database', async () => {
    const { token } = await createAdmin();
    await createEvent({ totalSeats: 100, availableSeats: 40 });
    await createEvent({ totalSeats: 50, availableSeats: 50 });
    await createEvent({ totalSeats: 20, availableSeats: 20, dateTime: futureDate(-4) });
    await createEvent({ totalSeats: 999, availableSeats: 999, isDeleted: true });

    const res = await request(app).get('/api/events/stats').set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      totalEvents: 3,
      upcomingEvents: 2,
      totalSeats: 170,
      seatsAvailable: 110,
      ticketsSold: 60,
    });
  });

  it('rejects a normal user with 403', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/events/stats').set(auth(token));

    expect(res.status).toBe(403);
  });
});