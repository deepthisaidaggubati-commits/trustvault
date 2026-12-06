import 'server-only';
import { NextResponse } from 'next/server';
import { HttpError } from '@/server/http/errors';

const NO_STORE_HEADERS = {
  // Never cache authenticated or user-specific API responses in browsers or CDNs.
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Cookie',
} as const;

export async function readJsonBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, 'invalid_input');
  }
}

export function json(
  data: unknown,
  status = 200,
  headers?: HeadersInit,
): NextResponse {
  const merged = new Headers(headers);
  merged.set('Cache-Control', NO_STORE_HEADERS['Cache-Control']);
  merged.set('Vary', NO_STORE_HEADERS.Vary);
  return NextResponse.json(data, { status, headers: merged });
}

export function noContent(status = 204, headers?: HeadersInit): NextResponse {
  const merged = new Headers(headers);
  merged.set('Cache-Control', NO_STORE_HEADERS['Cache-Control']);
  merged.set('Vary', NO_STORE_HEADERS.Vary);
  return new NextResponse(null, { status, headers: merged });
}
