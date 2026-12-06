import 'server-only';
import { cache } from 'react';
import { getSessionCookie } from '@/server/auth/cookies';
import { type CurrentUser, validateSessionToken } from '@/server/auth/session';
import { HttpError } from '@/server/http/errors';

// Memoized per React server request so layout and page checks share one DB lookup.
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await getSessionCookie();
  if (!token) return null;
  return validateSessionToken(token);
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new HttpError(401, 'unauthenticated');
  }
  return user;
}
