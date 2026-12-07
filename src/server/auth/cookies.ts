import 'server-only';
import { cookies } from 'next/headers';
import { getIsHttps, isHttps } from '@/lib/env';

// Use __Host- prefix over HTTPS so the cookie is bound to the exact host, Path=/, and Secure.
export const COOKIE_NAME = isHttps ? '__Host-tv_session' : 'tv_session';
const MAX_AGE_SECONDS = 12 * 60 * 60;

function resolveCookieName(): string {
  return getIsHttps() ? '__Host-tv_session' : 'tv_session';
}

export function sessionCookieOptions(expiresAt: Date) {
  const secure = getIsHttps();
  return {
    httpOnly: true,
    secure,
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
  (await cookies()).set(
    resolveCookieName(),
    token,
    sessionCookieOptions(expiresAt),
  );
}

export async function clearSessionCookie(): Promise<void> {
  const secure = getIsHttps();
  (await cookies()).set(resolveCookieName(), '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function getSessionCookie(): Promise<string | undefined> {
  return (await cookies()).get(resolveCookieName())?.value;
}
