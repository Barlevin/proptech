import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}

export const badRequest = (code = 'bad_request', details?: unknown) =>
  new HttpError(400, code, undefined, details);
export const unauthorized = (code = 'unauthorized') => new HttpError(401, code);
export const forbidden = (code = 'forbidden') => new HttpError(403, code);
export const notFound = (code = 'not_found') => new HttpError(404, code);
export const conflict = (code = 'conflict') => new HttpError(409, code);

/** `router.param` handler that rejects malformed ids before they reach Prisma. */
export function uuidParam(_req: Request, _res: Response, next: NextFunction, value: string) {
  if (!UUID_RE.test(value)) throw notFound();
  next();
}

export function parse<S extends ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw badRequest('validation_error', result.error.flatten());
  return result.data;
}
