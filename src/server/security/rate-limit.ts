import 'server-only';
import { and, count, eq, gte, sql } from 'drizzle-orm';
import { type Executor } from '@/server/db/client';
import { auditLog } from '@/server/db/schema';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_EMAIL_FAILURES = 5;
const MAX_IP_FAILURES = 20;

export async function isLoginRateLimited(
  exec: Executor,
  email: string,
  ip: string | null,
): Promise<boolean> {
  const since = new Date(Date.now() - WINDOW_MS);

  // Uses partial expression index audit_log_login_failed_email_idx.
  const [emailRow] = await exec
    .select({ total: count() })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.action, 'user.login_failed'),
        gte(auditLog.occurredAt, since),
        sql`${auditLog.details}->>'email' = ${email}`,
      ),
    );

  if ((emailRow?.total ?? 0) >= MAX_EMAIL_FAILURES) {
    return true;
  }

  if (ip) {
    const [ipRow] = await exec
      .select({ total: count() })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.action, 'user.login_failed'),
          gte(auditLog.occurredAt, since),
          eq(auditLog.ip, ip),
        ),
      );

    if ((ipRow?.total ?? 0) >= MAX_IP_FAILURES) {
      return true;
    }
  }

  return false;
}
