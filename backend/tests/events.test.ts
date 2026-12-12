import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { freshApp, adminToken, userToken, eventPayload, daysFromNow, type App } from './helpers';

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Admin ke naam se event banata hai. */
async function createEvent(app: App, token: string, overrides: Record<string, unknown> = {}) {
  return request(app).post('/api/events').set(auth(token)).send(eventPayload(overrides));
}

describe('authentication on events', () => {
  it('rejects requests without a token with 401', async () => {
    const res = await request(freshApp()).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('rejects an invalid token with 401', async () => {
    const res = await request(freshApp()).get('/api/events').set(auth('garbage'));
    expect(res.status).toBe(401);
  });
});

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const app = freshApp();
    const res = await createEvent(app, await adminToken(app));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      code: 'EVT-001',
      name: 'Rock Night',
      venue: 'City Arena',
      category: 'concert',
      price: 500,
      seatsAvailable: 100,
    });
    expect(typeof res.body.id).toBe('number');
  });

  it('forbids a normal user with 403', async () => {
    const app = freshApp();
    const res = await createEvent(app, await userToken(app));
    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code with 409', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    await createEvent(app, token);
    const res = await createEvent(app, token, { name: 'Another Show' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/code/i);
  });

  it.each([
    ['missing code', { code: '' }],
    ['missing name', { name: '' }],
    ['missing venue', { venue: '' }],
    ['missing category', { category: '' }],
    ['invalid date', { dateTime: 'not-a-date' }],
    ['negative price', { price: -5 }],
    ['non-numeric price', { price: 'free' }],
    ['negative seats', { seatsAvailable: -1 }],
    ['fractional seats', { seatsAvailable: 2.5 }],
  ])('rejects invalid data: %s', async (_label, overrides) => {
    const app = freshApp();
    const res = await createEvent(app, await adminToken(app), overrides);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    await createEvent(app, token, { code: 'LATE', dateTime: daysFromNow(20) });
    await createEvent(app, token, { code: 'SOON', dateTime: daysFromNow(2) });
    await createEvent(app, token, { code: 'PAST', dateTime: daysFromNow(-3) });

    const res = await request(app).get('/api/events').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATE']);
  });

  it('is visible to normal users too', async () => {
    const app = freshApp();
    await createEvent(app, await adminToken(app));
    const res = await request(app).get('/api/events').set(auth(await userToken(app)));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe('GET /api/events/search', () => {
  /** 3 alag events banata hai jin par search filters test honge. */
  async function seed() {
    const app = freshApp();
    const token = await adminToken(app);
    await createEvent(app, token, {
      code: 'A', name: 'Rock Night', venue: 'City Arena', category: 'concert', price: 500, dateTime: daysFromNow(5),
    });
    await createEvent(app, token, {
      code: 'B', name: 'Tech Summit', venue: 'Expo Hall', category: 'conference', price: 2000, dateTime: daysFromNow(15),
    });
    await createEvent(app, token, {
      code: 'C', name: 'Cricket Final', venue: 'City Stadium', category: 'sports', price: 1000, dateTime: daysFromNow(30),
    });
    return { app, token };
  }

  const codes = (body: { code: string }[]) => body.map((e) => e.code).sort();

  it('finds events by partial name, ignoring case', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search?name=rock').set(auth(token));
    expect(res.status).toBe(200);
    expect(codes(res.body)).toEqual(['A']);
  });

  it('finds events by partial venue', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search?venue=city').set(auth(token));
    expect(codes(res.body)).toEqual(['A', 'C']);
  });

  it('finds events by category', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search?category=sports').set(auth(token));
    expect(codes(res.body)).toEqual(['C']);
  });

  it('finds events inside a date range', async () => {
    const { app, token } = await seed();
    const from = daysFromNow(10);
    const to = daysFromNow(20);
    const res = await request(app)
      .get(`/api/events/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .set(auth(token));
    expect(codes(res.body)).toEqual(['B']);
  });

  it('finds events inside a price range', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search?minPrice=800&maxPrice=1500').set(auth(token));
    expect(codes(res.body)).toEqual(['C']);
  });

  it('combines several filters', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search?venue=city&maxPrice=600').set(auth(token));
    expect(codes(res.body)).toEqual(['A']);
  });

  it('returns an empty list when nothing matches', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search?name=nothing-like-this').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('is not mistaken for an event id', async () => {
    const { app, token } = await seed();
    const res = await request(app).get('/api/events/search').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update event details', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    const created = await createEvent(app, token);
    const res = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set(auth(token))
      .send({ name: 'Rock Night 2', price: 750 });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Rock Night 2');
    expect(res.body.price).toBe(750);
    expect(res.body.venue).toBe('City Arena'); // jo nahi bheja wo waisa hi rehta hai
  });

  it('allows keeping the same event code on the same event', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    const created = await createEvent(app, token);
    const res = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set(auth(token))
      .send({ code: 'EVT-001', name: 'Renamed' });
    expect(res.status).toBe(200);
  });

  it('rejects a code that belongs to another event with 409', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    await createEvent(app, token, { code: 'ONE' });
    const second = await createEvent(app, token, { code: 'TWO' });
    const res = await request(app).put(`/api/events/${second.body.id}`).set(auth(token)).send({ code: 'ONE' });
    expect(res.status).toBe(409);
  });

  it('rejects invalid data with 400', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    const created = await createEvent(app, token);
    const res = await request(app).put(`/api/events/${created.body.id}`).set(auth(token)).send({ price: -1 });
    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown event', async () => {
    const app = freshApp();
    const res = await request(app).put('/api/events/999').set(auth(await adminToken(app))).send({ name: 'X' });
    expect(res.status).toBe(404);
  });

  it('forbids a normal user with 403', async () => {
    const app = freshApp();
    const created = await createEvent(app, await adminToken(app));
    const res = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set(auth(await userToken(app)))
      .send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const app = freshApp();
    const token = await adminToken(app);
    const created = await createEvent(app, token);
    const res = await request(app).delete(`/api/events/${created.body.id}`).set(auth(token));
    expect(res.status).toBe(204);

    const list = await request(app).get('/api/events').set(auth(token));
    expect(list.body).toEqual([]);
  });

  it('returns 404 for an unknown event', async () => {
    const app = freshApp();
    const res = await request(app).delete('/api/events/999').set(auth(await adminToken(app)));
    expect(res.status).toBe(404);
  });

  it('forbids a normal user with 403', async () => {
    const app = freshApp();
    const created = await createEvent(app, await adminToken(app));
    const res = await request(app).delete(`/api/events/${created.body.id}`).set(auth(await userToken(app)));
    expect(res.status).toBe(403);
  });
});