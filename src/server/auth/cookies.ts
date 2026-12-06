import 'server-only';
import { cookies } from 'next/headers';
import { isHttps } from '@/lib/env';

// Use __Host- prefix over HTTPS so the cookie is bound to the exact host, Path=/, and Secure.
export const COOKIE_NAME = isHttps ? '__Host-tv_session' : 'tv_session';
const MAX_AGE_SECONDS = 12 * 60 * 60;

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax' as const,
    path: '/',
    expires: expiresAt,
    maxAge: MAX_AGE_SECONDS,
  };
}

export async function setSessionCookie(
  token: string,
  expiresAt: Date,
): Promise<void> {
  (await cookies()).set(COOKIE_NAME, token, sessionCookieOptions(expiresAt));
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function getSessionCookie(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_NAME)?.value;
}
