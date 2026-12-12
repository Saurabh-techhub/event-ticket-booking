import { Router } from 'express';
import type { Db } from './db';
import { HttpError } from './errors';
import { requireAdmin, requireAuth } from './middleware';

interface EventRow {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  price: number;
  seats_available: number;
}

interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  price: number;
  seatsAvailable: number;
}

/** Database row ko API ke format (camelCase) me badalta hai. */
const toEvent = (r: EventRow) => ({
  id: r.id,
  code: r.code,
  name: r.name,
  venue: r.venue,
  category: r.category,
  dateTime: r.date_time,
  price: r.price,
  seatsAvailable: r.seats_available,
});

/**
 * Request body ko check karke saaf data deta hai.
 * partial = true (update) me sirf bheje gaye fields check hote hain.
 */
function parseEventInput(body: Record<string, unknown> | undefined, partial: boolean): Partial<EventInput> {
  const input = body ?? {};
  const data: Partial<EventInput> = {};

  for (const field of ['code', 'name', 'venue', 'category'] as const) {
    const value = input[field];
    if (value === undefined && partial) continue;
    if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `${field} is required`);
    data[field] = value.trim();
  }

  if (input.dateTime !== undefined || !partial) {
    const date = typeof input.dateTime === 'string' ? new Date(input.dateTime) : new Date(NaN);
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'dateTime must be a valid date and time');
    data.dateTime = date.toISOString(); // hamesha ek hi format me store hota hai
  }

  if (input.price !== undefined || !partial) {
    if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price < 0)
      throw new HttpError(400, 'price must be a number that is 0 or more');
    data.price = input.price;
  }

  if (input.seatsAvailable !== undefined || !partial) {
    if (!Number.isInteger(input.seatsAvailable) || (input.seatsAvailable as number) < 0)
      throw new HttpError(400, 'seatsAvailable must be a whole number that is 0 or more');
    data.seatsAvailable = input.seatsAvailable as number;
  }

  return data;
}

// ---- search ke chhote helpers ----
const queryText = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

function queryDate(v: unknown, label: string): string | undefined {
  const text = queryText(v);
  if (!text) return undefined;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, `${label} must be a valid date`);
  return date.toISOString();
}

function queryNumber(v: unknown, label: string): number | undefined {
  const text = queryText(v);
  if (!text) return undefined;
  const n = Number(text);
  if (!Number.isFinite(n)) throw new HttpError(400, `${label} must be a number`);
  return n;
}

export function eventsRouter(db: Db): Router {
  const router = Router();
  router.use(requireAuth); // is router ke saare endpoints login maangte hain

  const findById = (id: number) =>
    db.prepare('SELECT * FROM events WHERE id = ?').get(id) as unknown as EventRow | undefined;

  const codeTakenByOther = (code: string, exceptId?: number) =>
    db.prepare('SELECT id FROM events WHERE code = ? AND id != ?').get(code, exceptId ?? -1) !== undefined;

  // Event add karo (sirf admin)
  router.post('/', requireAdmin, (req, res) => {
    const data = parseEventInput(req.body, false) as EventInput;
    if (codeTakenByOther(data.code)) throw new HttpError(409, 'Event code already exists');

    const result = db
      .prepare(
        'INSERT INTO events (code, name, venue, category, date_time, price, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(data.code, data.name, data.venue, data.category, data.dateTime, data.price, data.seatsAvailable);

    res.status(201).json(toEvent(findById(Number(result.lastInsertRowid))!));
  });

  // Aane wale saare events, sabse jaldi wala pehle
  router.get('/', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC')
      .all(new Date().toISOString()) as unknown as EventRow[];
    res.json(rows.map(toEvent));
  });

  // Search: name, venue, category, date range, price range (sab optional)
  // Dhyaan: ye '/:id' wale routes se pehle hona chahiye.
  router.get('/search', (req, res) => {
    const conditions = ['date_time > ?'];
    const params: (string | number)[] = [new Date().toISOString()];

    const name = queryText(req.query.name);
    if (name) {
      conditions.push('name LIKE ?');
      params.push(`%${name}%`);
    }
    const venue = queryText(req.query.venue);
    if (venue) {
      conditions.push('venue LIKE ?');
      params.push(`%${venue}%`);
    }
    const category = queryText(req.query.category);
    if (category) {
      conditions.push('category = ? COLLATE NOCASE');
      params.push(category);
    }
    const from = queryDate(req.query.from, 'from');
    if (from) {
      conditions.push('date_time >= ?');
      params.push(from);
    }
    const to = queryDate(req.query.to, 'to');
    if (to) {
      conditions.push('date_time <= ?');
      params.push(to);
    }
    const minPrice = queryNumber(req.query.minPrice, 'minPrice');
    if (minPrice !== undefined) {
      conditions.push('price >= ?');
      params.push(minPrice);
    }
    const maxPrice = queryNumber(req.query.maxPrice, 'maxPrice');
    if (maxPrice !== undefined) {
      conditions.push('price <= ?');
      params.push(maxPrice);
    }

    const rows = db
      .prepare(`SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY date_time ASC`)
      .all(...params) as unknown as EventRow[];
    res.json(rows.map(toEvent));
  });

  // Event update karo (sirf admin). Jo fields nahi bheje wo waise hi rehte hain.
  router.put('/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const existing = findById(id);
    if (!existing) throw new HttpError(404, 'Event not found');

    const data = parseEventInput(req.body, true);
    if (data.code && codeTakenByOther(data.code, id)) throw new HttpError(409, 'Event code already exists');

    const merged = { ...toEvent(existing), ...data };
    db.prepare(
      'UPDATE events SET code = ?, name = ?, venue = ?, category = ?, date_time = ?, price = ?, seats_available = ? WHERE id = ?',
    ).run(merged.code, merged.name, merged.venue, merged.category, merged.dateTime, merged.price, merged.seatsAvailable, id);

    res.json(toEvent(findById(id)!));
  });

  // Event delete karo (sirf admin)
  router.delete('/:id', requireAdmin, (req, res) => {
    const result = db.prepare('DELETE FROM events WHERE id = ?').run(Number(req.params.id));
    if (result.changes === 0) throw new HttpError(404, 'Event not found');
    res.status(204).send();
  });

  return router;
}