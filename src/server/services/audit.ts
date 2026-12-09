import 'server-only';
import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { isUuid } from '@/lib/validation';
import { type CurrentUser } from '@/server/auth/session';
import { can, hasAnyRelationship, type Access } from '@/server/authz/policy';
import { db, type Executor } from '@/server/db/client';
import { auditLog, documents, shares, users } from '@/server/db/schema';
import { type RequestMeta } from '@/server/security/request-meta';

export const AUDIT_PAGE_SIZE = 50;

const USER_AUDIT_ACTIONS: AuditAction[] = [
  'user.signup',
  'user.login',
  'user.login_failed',
  'user.logout',
];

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
  | 'access.denied'
  | 'user.role_change';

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

export type AuditEntryView = {
  seq: number;
  occurredAt: Date;
  actorId: string | null;
  actorEmail: string | null;
  action: AuditAction;
  documentId: string | null;
  documentFilename: string | null;
  documentDeleted: boolean;
  targetUserId: string | null;
  targetUserEmail: string | null;
  outcome: AuditOutcome;
  ip: string | null;
  userAgent: string | null;
  details: Record<string, unknown>;
  prevHash: string;
  hash: string;
};

export type AuditListPage = {
  entries: AuditEntryView[];
  nextCursor: number | null;
};

export type ListDocumentAuditResult =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | ({ kind: 'ok' } & AuditListPage);

export type VerifyChainResult =
  | { kind: 'forbidden' }
  | {
      kind: 'ok';
      valid: boolean;
      checked: number;
      firstInvalidSeq: number | null;
      headHash: string;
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

async function enrichAuditRows(
  rows: Array<typeof auditLog.$inferSelect>,
): Promise<AuditEntryView[]> {
  if (rows.length === 0) return [];

  const docIds = Array.from(
    new Set(rows.map((r) => r.documentId).filter((v): v is string => !!v)),
  );
  const targetUserIds = Array.from(
    new Set(rows.map((r) => r.targetUserId).filter((v): v is string => !!v)),
  );

  const [docRows, userRows] = await Promise.all([
    docIds.length > 0
      ? db
          .select({
            id: documents.id,
            filename: documents.filename,
            deletedAt: documents.deletedAt,
          })
          .from(documents)
          .where(inArray(documents.id, docIds))
      : Promise.resolve([]),
    targetUserIds.length > 0
      ? db
          .select({ id: users.id, email: users.email })
          .from(users)
          .where(inArray(users.id, targetUserIds))
      : Promise.resolve([]),
  ]);

  const docMap = new Map(docRows.map((d) => [d.id, d]));
  const userMap = new Map(userRows.map((u) => [u.id, u.email]));

  return rows.map((row) => {
    const doc = row.documentId ? docMap.get(row.documentId) : undefined;
    return {
      seq: row.seq,
      occurredAt: row.occurredAt,
      actorId: row.actorId,
      actorEmail: row.actorEmail,
      action: row.action,
      documentId: row.documentId,
      documentFilename: doc?.filename ?? null,
      documentDeleted: doc ? doc.deletedAt !== null : row.documentId !== null,
      targetUserId: row.targetUserId,
      targetUserEmail: row.targetUserId
        ? (userMap.get(row.targetUserId) ?? null)
        : null,
      outcome: row.outcome,
      ip: row.ip,
      userAgent: row.userAgent,
      details: row.details,
      prevHash: row.prevHash,
      hash: row.hash,
    };
  });
}

export async function listForDocument(
  actor: CurrentUser,
  documentId: string,
  opts: { cursor?: number; action?: AuditAction } = {},
  meta?: RequestMeta,
): Promise<ListDocumentAuditResult> {
  if (!isUuid(documentId)) {
    if (meta) {
      await recordAudit(db, {
        actor: { id: actor.id, email: actor.email },
        action: 'access.denied',
        outcome: 'denied',
        meta,
        details: {
          attempted: 'read_audit',
          reason: 'not_found',
          rawId: documentId.slice(0, 64),
        },
      });
    }
    return { kind: 'not_found' };
  }

  // Special case for document audit: resolve ownership without filtering deleted_at
  // so owners and admins can inspect audit history after a document is soft-deleted.
  const [row] = await db
    .select({
      ownerId: documents.ownerId,
      deletedAt: documents.deletedAt,
      share: shares.permission,
    })
    .from(documents)
    .leftJoin(
      shares,
      and(
        eq(shares.documentId, documents.id),
        eq(shares.granteeId, actor.id),
        isNull(shares.revokedAt),
      ),
    )
    .where(eq(documents.id, documentId))
    .limit(1);

  if (!row) {
    if (meta) {
      await recordAudit(db, {
        actor: { id: actor.id, email: actor.email },
        action: 'access.denied',
        documentId,
        outcome: 'denied',
        meta,
        details: { attempted: 'read_audit', reason: 'not_found' },
      });
    }
    return { kind: 'not_found' };
  }

  const isDeleted = row.deletedAt !== null;
  const access: Access = {
    isOwner: row.ownerId === actor.id,
    isAdmin: actor.role === 'admin',
    // Active shares do not survive document deletion for audit access.
    share: isDeleted ? null : (row.share ?? null),
  };

  if (!hasAnyRelationship(access)) {
    if (meta) {
      await recordAudit(db, {
        actor: { id: actor.id, email: actor.email },
        action: 'access.denied',
        documentId,
        outcome: 'denied',
        meta,
        details: { attempted: 'read_audit', reason: 'not_found' },
      });
    }
    return { kind: 'not_found' };
  }

  if (!can(access, 'manage')) {
    if (meta) {
      await recordAudit(db, {
        actor: { id: actor.id, email: actor.email },
        action: 'access.denied',
        documentId,
        outcome: 'denied',
        meta,
        details: { attempted: 'read_audit', reason: 'forbidden' },
      });
    }
    return { kind: 'forbidden' };
  }

  const conditions = [eq(auditLog.documentId, documentId)];
  if (opts.cursor !== undefined) {
    conditions.push(lt(auditLog.seq, opts.cursor));
  }
  if (opts.action !== undefined) {
    conditions.push(eq(auditLog.action, opts.action));
  }

  const rows = await db
    .select()
    .from(auditLog)
    .where(and(...conditions))
    .orderBy(desc(auditLog.seq))
    .limit(AUDIT_PAGE_SIZE + 1);

  const hasMore = rows.length > AUDIT_PAGE_SIZE;
  const pageRows = hasMore ? rows.slice(0, AUDIT_PAGE_SIZE) : rows;
  const entries = await enrichAuditRows(pageRows);
  const nextCursor = hasMore
    ? (pageRows[pageRows.length - 1]?.seq ?? null)
    : null;

  return { kind: 'ok', entries, nextCursor };
}

export async function listForActor(
  actor: CurrentUser,
  opts: { cursor?: number; action?: AuditAction } = {},
): Promise<AuditListPage> {
  const conditions = [];

  if (actor.role !== 'admin') {
    // Non-admins only see events for documents they own (including other users'
    // accesses/denials on those docs) plus their own user.* auth events.
    const ownedDocIds = db
      .select({ id: documents.id })
      .from(documents)
      .where(eq(documents.ownerId, actor.id));

    conditions.push(
      or(
        inArray(auditLog.documentId, ownedDocIds),
        and(
          eq(auditLog.actorId, actor.id),
          inArray(auditLog.action, USER_AUDIT_ACTIONS),
        ),
      ),
    );
  }

  if (opts.cursor !== undefined) {
    conditions.push(lt(auditLog.seq, opts.cursor));
  }
  if (opts.action !== undefined) {
    conditions.push(eq(auditLog.action, opts.action));
  }

  const rows = await db
    .select()
    .from(auditLog)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLog.seq))
    .limit(AUDIT_PAGE_SIZE + 1);

  const hasMore = rows.length > AUDIT_PAGE_SIZE;
  const pageRows = hasMore ? rows.slice(0, AUDIT_PAGE_SIZE) : rows;
  const entries = await enrichAuditRows(pageRows);
  const nextCursor = hasMore
    ? (pageRows[pageRows.length - 1]?.seq ?? null)
    : null;

  return { entries, nextCursor };
}

export async function verifyChain(
  actor: CurrentUser,
  meta?: RequestMeta,
): Promise<VerifyChainResult> {
  if (actor.role !== 'admin') {
    if (meta) {
      await recordAudit(db, {
        actor: { id: actor.id, email: actor.email },
        action: 'access.denied',
        outcome: 'denied',
        meta,
        details: { attempted: 'admin_audit_verify', reason: 'forbidden' },
      });
    }
    return { kind: 'forbidden' };
  }

  const verifyResult = await db.execute<{
    valid: boolean;
    checked: string;
    first_invalid_seq: string | null;
  }>(
    sql`SELECT valid, checked::text AS checked, first_invalid_seq::text AS first_invalid_seq FROM audit_verify_chain()`,
  );

  const verifyRow = verifyResult.rows[0];
  if (!verifyRow) {
    throw new Error('audit_verify_chain returned no rows');
  }

  // Read the latest hash from audit_log because trustvault_app deliberately has no
  // direct privilege on audit_chain_head (when valid=true, both match).
  const [latest] = await db
    .select({ hash: auditLog.hash })
    .from(auditLog)
    .orderBy(desc(auditLog.seq))
    .limit(1);

  return {
    kind: 'ok',
    valid: Boolean(verifyRow.valid),
    checked: Number(verifyRow.checked),
    firstInvalidSeq:
      verifyRow.first_invalid_seq !== null
        ? Number(verifyRow.first_invalid_seq)
        : null,
    headHash: latest?.hash ?? '0'.repeat(64),
  };
}
