import { Router } from 'express';
import type { Db } from './db';
import { HttpError } from './errors';
import { requireAdmin, requireAuth, type AuthedRequest } from './middleware';

interface EventRow {
  id: number;
  price: number;
  date_time: string;
  seats_available: number;
}

interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  booked_at: string;
  status: string;
}

/** Ek poora kaam "saath me ya bilkul nahi" chalata hai. Beech me error aaye to sab undo ho jaata hai. */
function inTransaction<T>(db: Db, work: () => T): T {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Database row ko API ke format (camelCase) me badalta hai. */
const toBooking = (b: BookingRow) => ({
  id: b.id,
  eventId: b.event_id,
  tickets: b.tickets,
  totalPrice: b.total_price,
  status: b.status,
  bookedAt: b.booked_at,
});

const hasStarted = (event: EventRow) => new Date(event.date_time).getTime() <= Date.now();

export function bookingsRouter(db: Db): Router {
  const router = Router();

  const findEvent = (id: number) =>
    db.prepare('SELECT id, price, date_time, seats_available FROM events WHERE id = ?').get(id) as unknown as
      | EventRow
      | undefined;

  const userIdOf = (req: unknown) => (req as AuthedRequest).user!.id;

  // Tickets book karo
  router.post('/events/:id/book', requireAuth, (req, res) => {
    const tickets = req.body?.tickets;
    if (!Number.isInteger(tickets) || tickets < 1)
      throw new HttpError(400, 'tickets must be a whole number of at least 1');

    const eventId = Number(req.params.id);
    const booking = inTransaction(db, () => {
      const event = findEvent(eventId);
      if (!event) throw new HttpError(404, 'Event not found');
      if (hasStarted(event)) throw new HttpError(400, 'This event has already started');

      // Seats tabhi ghatengi jab itni seats bachi hon. Warna kuch bhi change nahi hota.
      const updated = db
        .prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?')
        .run(tickets, eventId, tickets);
      if (updated.changes === 0)
        throw new HttpError(400, `Only ${event.seats_available} seat(s) available for this event`);

      // Total price booking ke time ke price se banta hai, baad me price badle to fark nahi padta
      const totalPrice = Math.round(event.price * tickets * 100) / 100;
      const bookedAt = new Date().toISOString();
      const result = db
        .prepare(
          "INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status) VALUES (?, ?, ?, ?, ?, 'confirmed')",
        )
        .run(userIdOf(req), eventId, tickets, totalPrice, bookedAt);

      return db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(result.lastInsertRowid)) as unknown as BookingRow;
    });

    res.status(201).json(toBooking(booking));
  });

  // Event me seats badhao (sirf admin)
  router.post('/events/:id/add-seats', requireAuth, requireAdmin, (req, res) => {
    const seats = req.body?.seats;
    if (!Number.isInteger(seats) || seats < 1) throw new HttpError(400, 'seats must be a whole number of at least 1');

    const eventId = Number(req.params.id);
    if (!findEvent(eventId)) throw new HttpError(404, 'Event not found');

    db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, eventId);
    res.json({ id: eventId, seatsAvailable: findEvent(eventId)!.seats_available });
  });

  // Mere saare bookings, sabse naya pehle
  router.get('/bookings/me', requireAuth, (req, res) => {
    const rows = db
      .prepare(
        `SELECT b.*, e.code AS event_code, e.name AS event_name, e.venue AS event_venue, e.date_time AS event_date_time
         FROM bookings b JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`,
      )
      .all(userIdOf(req)) as unknown as (BookingRow & {
      event_code: string;
      event_name: string;
      event_venue: string;
      event_date_time: string;
    })[];

    res.json(
      rows.map((r) => ({
        ...toBooking(r),
        eventCode: r.event_code,
        eventName: r.event_name,
        eventVenue: r.event_venue,
        eventDateTime: r.event_date_time,
      })),
    );
  });

  // Booking cancel karo (sirf jisne book kiya wahi, event shuru hone se pehle)
  router.post('/bookings/:id/cancel', requireAuth, (req, res) => {
    const bookingId = Number(req.params.id);

    const cancelled = inTransaction(db, () => {
      const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as unknown as
        | BookingRow
        | undefined;
      if (!booking) throw new HttpError(404, 'Booking not found');
      if (booking.user_id !== userIdOf(req)) throw new HttpError(403, 'You can only cancel your own bookings');
      if (booking.status === 'cancelled') throw new HttpError(409, 'Booking is already cancelled');

      const event = findEvent(booking.event_id)!;
      if (hasStarted(event)) throw new HttpError(400, 'This event has already started, so it cannot be cancelled');

      db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
      // Tickets wapas seats me jaate hain (sirf ek baar, kyunki dobara cancel upar hi ruk jaata hai)
      db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(
        booking.tickets,
        booking.event_id,
      );

      return db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as unknown as BookingRow;
    });

    res.json(toBooking(cancelled));
  });

  return router;
}