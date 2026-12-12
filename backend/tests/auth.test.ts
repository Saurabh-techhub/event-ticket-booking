import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createDb } from '../src/db';
import { createApp } from '../src/app';

process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.JWT_SECRET = 'test-secret';

// Har test ko fresh, khaali database milta hai
function freshApp() {
  return createApp(createDb(':memory:'));
}

const validUser = { name: 'Asha', email: 'asha@example.com', password: 'secret123' };

describe('POST /api/auth/register', () => {
  it('registers a new user and never returns the password', async () => {
    const res = await request(freshApp()).post('/api/auth/register').send(validUser);
    expect(res.status).toBe(201);
    expect(res.body.email).toBe('asha@example.com');
    expect(res.body.role).toBe('user');
    expect(res.body.password).toBeUndefined();
    expect(res.body.password_hash).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    const app = freshApp();
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app).post('/api/auth/register').send(validUser);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already/i);
  });

  it('rejects an invalid email with 400', async () => {
    const res = await request(freshApp())
      .post('/api/auth/register')
      .send({ ...validUser, email: 'not-an-email' });
    expect(res.status).toBe(400);
  });

  it('rejects a short password with 400', async () => {
    const res = await request(freshApp())
      .post('/api/auth/register')
      .send({ ...validUser, password: '123' });
    expect(res.status).toBe(400);
  });

  it('rejects a missing name with 400', async () => {
    const res = await request(freshApp())
      .post('/api/auth/register')
      .send({ email: 'a@b.com', password: 'secret123' });
    expect(res.status).toBe(400);
  });

  it('gives the admin role to the configured admin email', async () => {
    const res = await request(freshApp())
      .post('/api/auth/register')
      .send({ name: 'Boss', email: 'admin@example.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('admin');
  });
});

describe('POST /api/auth/login', () => {
  it('returns a JWT token for correct credentials', async () => {
    const app = freshApp();
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe(validUser.email);
  });

  it('rejects a wrong password with 401', async () => {
    const app = freshApp();
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'wrongpass' });
    expect(res.status).toBe(401);
  });

  it('rejects an unknown email with 401', async () => {
    const res = await request(freshApp())
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'secret123' });
    expect(res.status).toBe(401);
  });
});