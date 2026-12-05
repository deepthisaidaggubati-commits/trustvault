import 'server-only';
import { type Executor } from '@/server/db/client';
import { auditLog } from '@/server/db/schema';

export type AuditAction =
  | 'user.signup'
  | 'user.login'
  | 'user.login_failed'
  | 'user.logout'
  | 'document.upload'
  | 'document.view'
  | 'document.download'
  | 'document.delete'
  | 'share.grant'
  | 'share.update'
  | 'share.revoke'
  | 'access.denied';

export type AuditOutcome = 'success' | 'denied' | 'failure';

export type AuditActor = {
  id: string;
  email: string;
};

export type AuditMeta = {
  ip: string | null;
  userAgent: string | null;
};

export type AuditInput = {
  actor?: AuditActor | null;
  actorEmail?: string | null;
  action: AuditAction;
  documentId?: string | null;
  targetUserId?: string | null;
  outcome: AuditOutcome;
  meta: AuditMeta;
  details?: Record<string, unknown>;
};

export async function recordAudit(exec: Executor, entry: AuditInput) {
  // Intentionally no try/catch: audit writes must fail closed so an action cannot
  // succeed without leaving an entry in the same database transaction.
  await exec.insert(auditLog).values({
    actorId: entry.actor?.id ?? null,
    actorEmail: entry.actor?.email ?? entry.actorEmail ?? null,
    action: entry.action,
    documentId: entry.documentId ?? null,
    targetUserId: entry.targetUserId ?? null,
    outcome: entry.outcome,
    ip: entry.meta.ip,
    userAgent: entry.meta.userAgent,
    details: entry.details ?? {},
    // seq, occurred_at, prev_hash, and hash are overwritten by the DB trigger.
  });
}
