import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '@proptech/shared';
import { env } from '../config/env';
import { forbidden, unauthorized } from '../lib/http';

export interface AuthUser {
  id: string;
  role: Role | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

/** Some hosting proxies strip `Authorization`, so the web client also sends the token as `X-Access-Token`. */
function accessToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  const fallback = req.headers['x-access-token'];
  return typeof fallback === 'string' && fallback ? fallback : undefined;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = accessToken(req);
  if (!token) throw unauthorized();
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
    req.user = { id: payload.sub as string, role: (payload.role as Role | null) ?? null };
  } catch {
    throw unauthorized('token_expired');
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized();
    if (!req.user.role || !roles.includes(req.user.role)) throw forbidden('wrong_role');
    next();
  };
}

export function currentUser(req: Request): AuthUser {
  if (!req.user) throw unauthorized();
  return req.user;
}
