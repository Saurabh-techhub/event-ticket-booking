import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Db } from './db';
import { HttpError } from './errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

export const jwtSecret = () => process.env.JWT_SECRET ?? 'dev-secret-change-me';
const adminEmail = () => process.env.ADMIN_EMAIL?.toLowerCase();

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
}

/** User ka safe version (password hash ke bina). */
const publicUser = (u: UserRow) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

export function authRouter(db: Db): Router {
  const router = Router();

  router.post('/register', (req, res) => {
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) throw new HttpError(400, 'Name is required');
    if (typeof email !== 'string' || !EMAIL_RE.test(email)) throw new HttpError(400, 'A valid email is required');
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH)
      throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) throw new HttpError(409, 'Email is already registered');

    const role = normalizedEmail === adminEmail() ? 'admin' : 'user';
    const result = db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(name.trim(), normalizedEmail, bcrypt.hashSync(password, 10), role);

    res.status(201).json({ id: Number(result.lastInsertRowid), name: name.trim(), email: normalizedEmail, role });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string')
      throw new HttpError(400, 'Email and password are required');

    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as unknown as UserRow | undefined;

    // Dono case (email galat / password galat) me same message, taaki koi email guess na kar sake
    if (!user || !bcrypt.compareSync(password, user.password_hash))
      throw new HttpError(401, 'Invalid email or password');

    const token = jwt.sign({ sub: user.id, role: user.role }, jwtSecret(), { expiresIn: '1d' });
    res.json({ token, user: publicUser(user) });
  });

  return router;
}