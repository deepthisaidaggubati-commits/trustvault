import 'server-only';
import { sql, desc } from 'drizzle-orm';
import {
  bigint,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// Custom bytea column type for AES-256-GCM ciphertext, IV, and auth tag storage.
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

export const userRoleEnum = pgEnum('user_role', ['user', 'admin']);

export const sharePermissionEnum = pgEnum('share_permission', [
  'view',
  'download',
]);

export const auditOutcomeEnum = pgEnum('audit_outcome', [
  'success',
  'denied',
  'failure',
]);

export const auditActionEnum = pgEnum('audit_action', [
  'user.signup',
  'user.login',
  'user.login_failed',
  'user.logout',
  'document.upload',
  'document.view',
  'document.download',
  'document.delete',
  'share.grant',
  'share.update',
  'share.revoke',
  'access.denied',
  // Admin promotion via the owner-only CLI; audited so role changes are never silent (G5).
  'user.role_change',
]);

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // Always normalized to lowercase before insert/lookup.
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRoleEnum('role').notNull().default('user'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex('users_email_idx').on(t.email)],
);

export const sessions = pgTable(
  'sessions',
  {
    // Hex SHA-256 of the raw session token; raw tokens are never stored server-side.
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    ip: text('ip'),
    userAgent: text('user_agent'),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
);

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // Restrict deletion of users who still own documents so audit references stay meaningful.
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    filename: text('filename').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    sha256: text('sha256').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    // Soft delete preserves the document row for audit trail readability while blobs are purged.
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
    deletedBy: uuid('deleted_by'),
  },
  (t) => [
    index('documents_owner_active_idx')
      .on(t.ownerId)
      .where(sql`${t.deletedAt} IS NULL`),
  ],
);

export const documentBlobs = pgTable('document_blobs', {
  // Content row is deleted on document soft-delete (content purge).
  documentId: uuid('document_id')
    .primaryKey()
    .references(() => documents.id, { onDelete: 'cascade' }),
  ciphertext: bytea('ciphertext').notNull(),
  iv: bytea('iv').notNull(),
  authTag: bytea('auth_tag').notNull(),
});

export const shares = pgTable(
  'shares',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'restrict' }),
    granteeId: uuid('grantee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    permission: sharePermissionEnum('permission').notNull(),
    grantedBy: uuid('granted_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    grantedAt: timestamp('granted_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
    revokedBy: uuid('revoked_by'),
  },
  (t) => [
    // At most one active (unrevoked) share per (document, grantee) pair.
    uniqueIndex('shares_active_doc_grantee_idx')
      .on(t.documentId, t.granteeId)
      .where(sql`${t.revokedAt} IS NULL`),
    index('shares_active_grantee_idx')
      .on(t.granteeId)
      .where(sql`${t.revokedAt} IS NULL`),
  ],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: bigint('id', { mode: 'number' })
      .generatedAlwaysAsIdentity()
      .primaryKey(),
    // Overwritten by BEFORE INSERT trigger to serialize the hash chain.
    seq: bigint('seq', { mode: 'number' })
      .notNull()
      .unique()
      .default(sql`0`),
    // Overwritten by BEFORE INSERT trigger with clock_timestamp() so callers cannot backdate.
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    // Deliberately NO foreign keys on audit_log so deletes/cascades can never erase history.
    actorId: uuid('actor_id'),
    actorEmail: text('actor_email'),
    action: auditActionEnum('action').notNull(),
    documentId: uuid('document_id'),
    targetUserId: uuid('target_user_id'),
    outcome: auditOutcomeEnum('outcome').notNull(),
    ip: text('ip'),
    userAgent: text('user_agent'),
    details: jsonb('details')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    prevHash: text('prev_hash').notNull().default(''),
    hash: text('hash').notNull().default(''),
  },
  (t) => [
    index('audit_log_doc_seq_idx').on(t.documentId, desc(t.seq)),
    index('audit_log_actor_seq_idx').on(t.actorId, desc(t.seq)),
    index('audit_log_action_occurred_idx').on(t.action, t.occurredAt),
    // Expression index for fast per-email failed-login rate limiting.
    index('audit_log_login_failed_email_idx')
      .on(sql`((${t.details}->>'email'))`)
      .where(sql`${t.action} = 'user.login_failed'`),
  ],
);
