import 'server-only';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { isUuid } from '@/lib/validation';
import { type CurrentUser } from '@/server/auth/session';
import { can } from '@/server/authz/policy';
import { resolveAccess } from '@/server/authz/resolve-access';
import { db } from '@/server/db/client';
import { shares, users } from '@/server/db/schema';
import { type RequestMeta } from '@/server/security/request-meta';
import { recordAudit } from '@/server/services/audit';

export type ShareEntry = {
  granteeId: string;
  email: string;
  permission: 'view' | 'download';
  grantedAt: Date;
};

export type ShareMutationResult =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | { kind: 'user_not_found' }
  | { kind: 'invalid_grantee' }
  | { kind: 'created'; share: ShareEntry }
  | { kind: 'updated'; share: ShareEntry }
  | { kind: 'unchanged'; share: ShareEntry };

export type ListSharesResult =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | { kind: 'ok'; shares: ShareEntry[] };

export type RevokeShareResult =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | { kind: 'share_not_found' }
  | { kind: 'ok' };

export async function shareDocument(
  actor: CurrentUser,
  documentId: string,
  input: { email: string; permission: 'view' | 'download' },
  meta: RequestMeta,
  executor: Pick<typeof db, 'transaction'> = db,
): Promise<ShareMutationResult> {
  const result = await executor.transaction(async (tx) => {
    const resolved = await resolveAccess(tx, actor, documentId);
    if (!resolved) return { kind: 'not_found' as const };
    if (!can(resolved.access, 'manage')) return { kind: 'forbidden' as const };

    const [grantee] = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (!grantee) return { kind: 'user_not_found' as const };

    // Prevent sharing with the owner or self-granting elevated access.
    if (grantee.id === resolved.doc.ownerId || grantee.id === actor.id) {
      return { kind: 'invalid_grantee' as const };
    }

    const [existing] = await tx
      .select({
        id: shares.id,
        permission: shares.permission,
        grantedAt: shares.grantedAt,
      })
      .from(shares)
      .where(
        and(
          eq(shares.documentId, documentId),
          eq(shares.granteeId, grantee.id),
          isNull(shares.revokedAt),
        ),
      )
      .limit(1);

    if (existing) {
      if (existing.permission === input.permission) {
        return {
          kind: 'unchanged' as const,
          share: {
            granteeId: grantee.id,
            email: grantee.email,
            permission: existing.permission,
            grantedAt: existing.grantedAt,
          },
        };
      }

      await tx
        .update(shares)
        .set({ permission: input.permission })
        .where(eq(shares.id, existing.id));

      await recordAudit(tx, {
        actor: { id: actor.id, email: actor.email },
        action: 'share.update',
        documentId,
        targetUserId: grantee.id,
        outcome: 'success',
        meta,
        details: { from: existing.permission, to: input.permission },
      });

      return {
        kind: 'updated' as const,
        share: {
          granteeId: grantee.id,
          email: grantee.email,
          permission: input.permission,
          grantedAt: existing.grantedAt,
        },
      };
    }

    const [inserted] = await tx
      .insert(shares)
      .values({
        documentId,
        granteeId: grantee.id,
        permission: input.permission,
        grantedBy: actor.id,
      })
      .returning({ grantedAt: shares.grantedAt });

    await recordAudit(tx, {
      actor: { id: actor.id, email: actor.email },
      action: 'share.grant',
      documentId,
      targetUserId: grantee.id,
      outcome: 'success',
      meta,
      details: { permission: input.permission },
    });

    return {
      kind: 'created' as const,
      share: {
        granteeId: grantee.id,
        email: grantee.email,
        permission: input.permission,
        grantedAt: inserted?.grantedAt ?? new Date(),
      },
    };
  });

  if (result.kind === 'not_found' || result.kind === 'forbidden') {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId: isUuid(documentId) ? documentId : null,
      details: {
        attempted: 'share',
        reason: result.kind,
        ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }),
      },
    });
  }

  return result;
}

export async function listShares(
  actor: CurrentUser,
  documentId: string,
  meta: RequestMeta,
): Promise<ListSharesResult> {
  const resolved = await resolveAccess(db, actor, documentId);
  if (!resolved) {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId: isUuid(documentId) ? documentId : null,
      details: {
        attempted: 'list_shares',
        reason: 'not_found',
        ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }),
      },
    });
    return { kind: 'not_found' };
  }

  if (!can(resolved.access, 'manage')) {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId,
      details: { attempted: 'list_shares', reason: 'forbidden' },
    });
    return { kind: 'forbidden' };
  }

  const rows = await db
    .select({
      granteeId: users.id,
      email: users.email,
      permission: shares.permission,
      grantedAt: shares.grantedAt,
    })
    .from(shares)
    .innerJoin(users, eq(users.id, shares.granteeId))
    .where(and(eq(shares.documentId, documentId), isNull(shares.revokedAt)))
    .orderBy(desc(shares.grantedAt));

  return { kind: 'ok', shares: rows };
}

export async function revokeShare(
  actor: CurrentUser,
  documentId: string,
  granteeId: string,
  meta: RequestMeta,
): Promise<RevokeShareResult> {
  const result = await db.transaction(async (tx) => {
    const resolved = await resolveAccess(tx, actor, documentId);
    if (!resolved) return { kind: 'not_found' as const };
    if (!can(resolved.access, 'manage')) return { kind: 'forbidden' as const };
    if (!isUuid(granteeId)) return { kind: 'share_not_found' as const };

    // Always scope revocation by (document_id, grantee_id), never by share.id (TH-10).
    const [revoked] = await tx
      .update(shares)
      .set({ revokedAt: new Date(), revokedBy: actor.id })
      .where(
        and(
          eq(shares.documentId, documentId),
          eq(shares.granteeId, granteeId),
          isNull(shares.revokedAt),
        ),
      )
      .returning({ id: shares.id });

    if (!revoked) {
      return { kind: 'share_not_found' as const };
    }

    await recordAudit(tx, {
      actor: { id: actor.id, email: actor.email },
      action: 'share.revoke',
      documentId,
      targetUserId: granteeId,
      outcome: 'success',
      meta,
    });

    return { kind: 'ok' as const };
  });

  if (result.kind === 'not_found' || result.kind === 'forbidden') {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId: isUuid(documentId) ? documentId : null,
      targetUserId: isUuid(granteeId) ? granteeId : null,
      details: {
        attempted: 'revoke',
        reason: result.kind,
        ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }),
      },
    });
  }

  return result;
}
