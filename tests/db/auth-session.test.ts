import { randomBytes } from 'node:crypto';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { desc, eq } from 'drizzle-orm';
import { db, pool } from '@/server/db/client';
import { auditLog, sessions, users } from '@/server/db/schema';
import { hashToken, validateSessionToken } from '@/server/auth/session';
import { signupUser } from '@/server/services/users';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

describe('auth DB persistence & expired sessions (T-AUTH-01, T-AUTH-11)', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('T-AUTH-01: signup stores $argon2id$ hash (never plaintext), hashed session, and audit row', async () => {
    const email = `db-auth-${randomBytes(6).toString('hex')}@example.test`;
    const password = `DbAuth!${randomBytes(12).toString('base64url')}`;

    const { user, session } = await signupUser(email, password, {
      ip: '127.0.0.1',
      userAgent: 'vitest-db',
    });

    const [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    expect(dbUser).toBeDefined();
    expect(dbUser!.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(dbUser!.passwordHash).not.toContain(password);
    expect(dbUser!.role).toBe('user');

    // DB stores sha256(token), never raw token.
    const [rawLookup] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, session.token))
      .limit(1);
    expect(rawLookup).toBeUndefined();

    const [hashLookup] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, hashToken(session.token)))
      .limit(1);
    expect(hashLookup).toBeDefined();

    const [auditRow] = await db
      .select()
      .from(auditLog)
      .where(eq(auditLog.actorId, user.id))
      .orderBy(desc(auditLog.seq))
      .limit(1);
    expect(auditRow?.action).toBe('user.signup');
    expect(auditRow?.outcome).toBe('success');
    expect(JSON.stringify(auditRow?.details ?? {})).not.toContain(password);
    expect(JSON.stringify(auditRow?.details ?? {})).not.toContain(
      session.token,
    );
  });

  it('T-AUTH-11: expired session row is rejected and deleted on validation', async () => {
    const email = `db-exp-${randomBytes(6).toString('hex')}@example.test`;
    const password = `DbExp!${randomBytes(12).toString('base64url')}`;

    const { user } = await signupUser(email, password, {
      ip: '127.0.0.1',
      userAgent: 'vitest-db',
    });

    const expiredToken = randomBytes(32).toString('base64url');
    const expiredId = hashToken(expiredToken);
    await db.insert(sessions).values({
      id: expiredId,
      userId: user.id,
      expiresAt: new Date(Date.now() - 60_000),
      ip: '127.0.0.1',
      userAgent: 'vitest-expired',
    });

    const validated = await validateSessionToken(expiredToken);
    expect(validated).toBeNull();

    const [remaining] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, expiredId))
      .limit(1);
    expect(remaining).toBeUndefined();
  });
});
