import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { jwtSecret } from './auth';
import { HttpError } from './errors';

/** Request jisme login kiye hue user ki details judi hoti hain. */
export interface AuthedRequest extends Request {
  user?: { id: number; role: string };
}

/** Token check karta hai. Token sahi ho to req.user set karke aage jaane deta hai. */
export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Authentication required');

  try {
    const payload = jwt.verify(token, jwtSecret()) as jwt.JwtPayload;
    req.user = { id: Number(payload.sub), role: String(payload.role) };
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
  next();
}

/** Sirf admin ko aage jaane deta hai. requireAuth ke baad lagana hai. */
export function requireAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Admin access required');
  next();
}