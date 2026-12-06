import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, type Executor } from '@/server/db/client';
import { sessions, users } from '@/server/db/schema';

// Absolute 12-hour session lifetime with no sliding extension to bound exposure.
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type CurrentUser = {
  id: string;
  email: string;
  role: 'user' | 'admin';
};

// 256 bits of CSPRNG entropy; the raw token lives only in the client's HttpOnly cookie.
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

// Store only SHA-256(token) in Postgres so a database dump cannot be replayed as a session.
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(
  exec: Executor,
  userId: string,
  meta: { ip: string | null; userAgent: string | null },
): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await exec.insert(sessions).values({
    id: hashToken(token),
    userId,
    expiresAt,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { token, expiresAt };
}

export async function deleteSessionByToken(
  exec: Executor,
  token: string,
): Promise<void> {
  if (!token || token.length > 100) return;
  await exec.delete(sessions).where(eq(sessions.id, hashToken(token)));
}

export async function validateSessionToken(
  token: string,
): Promise<CurrentUser | null> {
  if (!token || token.length > 100) return null;
  const id = hashToken(token);

  const [row] = await db
    .select({
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        email: users.email,
        role: users.role,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id))
    .limit(1);

  if (!row) return null;

  // Enforce absolute expiration server-side and purge expired session rows immediately.
  if (row.expiresAt.getTime() <= Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }

  // Role is read fresh from users on every request rather than cached in a token.
  return row.user;
}
