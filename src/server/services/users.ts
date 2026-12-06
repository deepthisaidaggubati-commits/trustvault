import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/server/db/client';
import { users } from '@/server/db/schema';
import {
  DUMMY_HASH,
  hashPassword,
  verifyPassword,
} from '@/server/auth/password';
import {
  type CurrentUser,
  createSession,
  deleteSessionByToken,
} from '@/server/auth/session';
export { getCurrentUser, requireUser } from '@/server/auth/current-user';
import { HttpError } from '@/server/http/errors';
import { isLoginRateLimited } from '@/server/security/rate-limit';
import { type RequestMeta } from '@/server/security/request-meta';
import { recordAudit } from '@/server/services/audit';

export type AuthResult = {
  user: CurrentUser;
  session: { token: string; expiresAt: Date };
};

export async function signupUser(
  email: string,
  password: string,
  meta: RequestMeta,
): Promise<AuthResult> {
  // Hash outside the DB transaction so CPU/memory work does not hold a Postgres connection open.
  const passwordHash = await hashPassword(password);

  return db.transaction(async (tx) => {
    // Role is hardcoded to 'user'; privilege elevation only happens via CLI admin script.
    const [inserted] = await tx
      .insert(users)
      .values({ email, passwordHash, role: 'user' })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id, email: users.email, role: users.role });

    if (!inserted) {
      throw new HttpError(409, 'email_exists');
    }

    const session = await createSession(tx, inserted.id, meta);
    await recordAudit(tx, {
      actor: { id: inserted.id, email: inserted.email },
      action: 'user.signup',
      outcome: 'success',
      meta,
    });

    return { user: inserted, session };
  });
}

export async function loginUser(
  email: string,
  password: string,
  meta: RequestMeta,
): Promise<AuthResult> {
  if (await isLoginRateLimited(db, email, meta.ip)) {
    await recordAudit(db, {
      actorEmail: email,
      action: 'user.login_failed',
      outcome: 'denied',
      meta,
      details: { email, reason: 'rate_limited' },
    });
    throw new HttpError(429, 'rate_limited');
  }

  const [found] = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  // Always run Argon2id verification (against DUMMY_HASH when unknown) to equalize timing.
  const valid = await verifyPassword(
    found?.passwordHash ?? DUMMY_HASH,
    password,
  );

  if (!found || !valid) {
    await recordAudit(db, {
      actor: found ? { id: found.id, email: found.email } : null,
      actorEmail: email,
      action: 'user.login_failed',
      outcome: 'failure',
      meta,
      details: { email, reason: 'invalid_credentials' },
    });
    // Return identical error for unknown email and wrong password to prevent enumeration.
    throw new HttpError(401, 'invalid_credentials');
  }

  const user: CurrentUser = {
    id: found.id,
    email: found.email,
    role: found.role,
  };

  return db.transaction(async (tx) => {
    // Always mint a fresh session token on login to prevent session fixation.
    const session = await createSession(tx, user.id, meta);
    await recordAudit(tx, {
      actor: { id: user.id, email: user.email },
      action: 'user.login',
      outcome: 'success',
      meta,
    });
    return { user, session };
  });
}

export async function logoutUser(
  actor: CurrentUser,
  rawToken: string | undefined,
  meta: RequestMeta,
): Promise<void> {
  await db.transaction(async (tx) => {
    if (rawToken) {
      await deleteSessionByToken(tx, rawToken);
    }
    await recordAudit(tx, {
      actor: { id: actor.id, email: actor.email },
      action: 'user.logout',
      outcome: 'success',
      meta,
    });
  });
}
