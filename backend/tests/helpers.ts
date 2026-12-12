import request from 'supertest';
import { createDb } from '../src/db';
import { createApp } from '../src/app';

process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.JWT_SECRET = 'test-secret';

export type App = ReturnType<typeof createApp>;

/** Har test ko fresh, khaali database wala app milta hai. */
export function freshApp(): App {
  return createApp(createDb(':memory:'));
}

/** User register karke login karta hai aur token wapas deta hai. */
export async function registerAndLogin(app: App, email: string, name = 'Test User'): Promise<string> {
  await request(app).post('/api/auth/register').send({ name, email, password: 'secret123' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'secret123' });
  return res.body.token as string;
}

export const adminToken = (app: App) => registerAndLogin(app, 'admin@example.com', 'Admin');
export const userToken = (app: App, email = 'user@example.com') => registerAndLogin(app, email);

/** Aaj se `days` din baad ki date (negative = beet chuki date). */
export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

/** Ek valid event ka data. Zaroorat ke hisaab se kuch fields badal sakte ho. */
export function eventPayload(overrides: Record<string, unknown> = {}) {
  return {
    code: 'EVT-001',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    dateTime: daysFromNow(10),
    price: 500,
    seatsAvailable: 100,
    ...overrides,
  };
}