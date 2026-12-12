import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { freshApp, adminToken, userToken, eventPayload, daysFromNow, type App } from './helpers';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Admin ke naam se event banata hai aur uska data wapas deta hai. */
async function createEvent(app: App, token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app).post('/api/events').set(auth(token)).send(eventPayload(overrides));
  return res.body as { id: number };
}

const book = (app: App, token: string, eventId: number, tickets: unknown) =>
  request(app).post(`/api/events/${eventId}/book`).set(auth(token)).send({ tickets });

const cancel = (app: App, token: string, bookingId: number) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set(auth(token));

/** Event ki abhi ki available seats (upcoming list se). */
async function seatsOf(app: App, token: string, eventId: number): Promise<number> {
  const res = await request(app).get('/api/events').set(auth(token));
  return res.body.find((e: { id: number }) => e.id === eventId).seatsAvailable;
}

describe('POST /api/events/:id/book', () => {
  it('books tickets, stores the booking and reduces seats', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { price: 500, seatsAvailable: 100 });

    const res = await book(app, user, event.id, 2);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ eventId: event.id, tickets: 2, totalPrice: 1000, status: 'confirmed' });
    expect(typeof res.body.id).toBe('number');
    expect(Number.isNaN(new Date(res.body.bookedAt).getTime())).toBe(false);
    expect(await seatsOf(app, user, event.id)).toBe(98);
  });

  it('requires a login token', async () => {
    const app = freshApp();
    const event = await createEvent(app, await adminToken(app));
    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });

  it('returns 404 for an unknown event', async () => {
    const app = freshApp();
    const res = await book(app, await userToken(app), 999, 1);
    expect(res.status).toBe(404);
  });

  it.each([
    ['zero', 0],
    ['negative', -2],
    ['fractional', 1.5],
    ['a string', '2'],
    ['null', null],
    ['missing', undefined],
  ])('rejects a ticket count that is %s and leaves seats unchanged', async (_label, tickets) => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 10 });

    const res = await book(app, user, event.id, tickets);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(await seatsOf(app, user, event.id)).toBe(10);
  });

  it('rejects more tickets than the seats available and leaves seats unchanged', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 5 });

    const res = await book(app, user, event.id, 6);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/seat/i);
    expect(await seatsOf(app, user, event.id)).toBe(5);
  });

  it('allows booking exactly the remaining seats, then reports sold out', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 5 });

    const first = await book(app, user, event.id, 5);
    expect(first.status).toBe(201);
    expect(await seatsOf(app, user, event.id)).toBe(0);

    const second = await book(app, user, event.id, 1);
    expect(second.status).toBe(400);
  });

  it('rejects booking an event that has already started', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { dateTime: daysFromNow(-1), seatsAvailable: 10 });

    const res = await book(app, user, event.id, 1);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started|past|passed/i);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 100 });

    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(admin)).send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(150);
    expect(await seatsOf(app, admin, event.id)).toBe(150);
  });

  it('forbids a normal user with 403', async () => {
    const app = freshApp();
    const event = await createEvent(app, await adminToken(app));
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(await userToken(app)))
      .send({ seats: 10 });
    expect(res.status).toBe(403);
  });

  it.each([
    ['zero', 0],
    ['negative', -5],
    ['fractional', 2.5],
    ['a string', '10'],
    ['missing', undefined],
  ])('rejects a seat count that is %s', async (_label, seats) => {
    const app = freshApp();
    const admin = await adminToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 10 });

    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set(auth(admin)).send({ seats });
    expect(res.status).toBe(400);
    expect(await seatsOf(app, admin, event.id)).toBe(10);
  });

  it('returns 404 for an unknown event', async () => {
    const app = freshApp();
    const res = await request(app)
      .post('/api/events/999/add-seats')
      .set(auth(await adminToken(app)))
      .send({ seats: 10 });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/bookings/me', () => {
  it('requires a login token', async () => {
    const res = await request(freshApp()).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it('lists only my bookings, newest first, with event details', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const asha = await userToken(app, 'asha@example.com');
    const ravi = await userToken(app, 'ravi@example.com');
    const rock = await createEvent(app, admin, { code: 'ROCK', name: 'Rock Night', venue: 'City Arena' });
    const tech = await createEvent(app, admin, { code: 'TECH', name: 'Tech Summit' });

    await book(app, asha, rock.id, 1);
    await book(app, ravi, rock.id, 3);
    await book(app, asha, tech.id, 2);

    const res = await request(app).get('/api/bookings/me').set(auth(asha));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toMatchObject({ eventId: tech.id, tickets: 2, eventName: 'Tech Summit' });
    expect(res.body[1]).toMatchObject({
      eventId: rock.id,
      tickets: 1,
      eventName: 'Rock Night',
      eventVenue: 'City Arena',
    });
    expect(res.body[1].eventDateTime).toBeDefined();
  });

  it('keeps the price paid even if the event price changes later', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { price: 500 });

    await book(app, user, event.id, 3);
    await request(app).put(`/api/events/${event.id}`).set(auth(admin)).send({ price: 900 });

    const res = await request(app).get('/api/bookings/me').set(auth(user));
    expect(res.body[0].totalPrice).toBe(1500);
  });

  it('includes cancelled bookings with their status', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin);
    const booking = await book(app, user, event.id, 1);
    await cancel(app, user, booking.body.id);

    const res = await request(app).get('/api/bookings/me').set(auth(user));
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe('cancelled');
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels my booking and returns the tickets to the seats available', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 10 });
    const booking = await book(app, user, event.id, 4);
    expect(await seatsOf(app, user, event.id)).toBe(6);

    const res = await cancel(app, user, booking.body.id);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
    expect(await seatsOf(app, user, event.id)).toBe(10);
  });

  it('forbids cancelling someone else’s booking with 403', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const asha = await userToken(app, 'asha@example.com');
    const ravi = await userToken(app, 'ravi@example.com');
    const event = await createEvent(app, admin, { seatsAvailable: 10 });
    const booking = await book(app, asha, event.id, 2);

    const res = await cancel(app, ravi, booking.body.id);
    expect(res.status).toBe(403);
    expect(await seatsOf(app, asha, event.id)).toBe(8);
  });

  it('cannot cancel the same booking twice and does not return seats twice', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 10 });
    const booking = await book(app, user, event.id, 4);

    await cancel(app, user, booking.body.id);
    const second = await cancel(app, user, booking.body.id);
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/already/i);
    expect(await seatsOf(app, user, event.id)).toBe(10);
  });

  it('cannot cancel once the event has started', async () => {
    const app = freshApp();
    const admin = await adminToken(app);
    const user = await userToken(app);
    const event = await createEvent(app, admin, { seatsAvailable: 10 });
    const booking = await book(app, user, event.id, 2);

    // Admin event ki date beeti hui kar deta hai, matlab event shuru ho chuka hai
    await request(app).put(`/api/events/${event.id}`).set(auth(admin)).send({ dateTime: daysFromNow(-1) });

    const res = await cancel(app, user, booking.body.id);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started|past|passed/i);
  });

  it('returns 404 for an unknown booking', async () => {
    const app = freshApp();
    const res = await cancel(app, await userToken(app), 999);
    expect(res.status).toBe(404);
  });

  it('requires a login token', async () => {
    const res = await request(freshApp()).post('/api/bookings/1/cancel');
    expect(res.status).toBe(401);
  });
});