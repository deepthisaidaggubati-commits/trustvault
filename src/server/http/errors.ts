import 'server-only';
import { ZodError } from 'zod';
import { json } from '@/server/http/respond';

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export function toResponse(err: unknown) {
  if (err instanceof HttpError) {
    return json({ error: err.code }, err.status);
  }
  if (err instanceof ZodError) {
    return json({ error: 'invalid_input' }, 400);
  }
  // Never leak stack traces, SQL errors, or internal details to clients.
  return json({ error: 'internal_error' }, 500);
}
