import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import type { Db } from './db';
import { authRouter } from './auth';
import { eventsRouter } from './events';
import { bookingsRouter } from './bookings';
import { HttpError } from './errors';

/** Express app banata hai. Db bahar se aata hai, isliye tests apna DB de sakte hain. */
export function createApp(db: Db) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api/auth', authRouter(db));
  app.use('/api/events', eventsRouter(db));
  app.use('/api', bookingsRouter(db));

  // Saare errors yahin se JSON me jaate hain
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
    } else if ((err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON body' });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}