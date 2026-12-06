import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { isUuid } from '@/lib/validation';
import { type CurrentUser } from '@/server/auth/session';
import { hasAnyRelationship, type Access } from '@/server/authz/policy';
import { type Executor } from '@/server/db/client';
import { documents, shares } from '@/server/db/schema';

export type ResolvedAccess = {
  doc: typeof documents.$inferSelect;
  access: Access;
};

export async function resolveAccess(
  exec: Executor,
  actor: CurrentUser,
  documentId: string,
): Promise<ResolvedAccess | null> {
  // Reject malformed UUIDs before querying Postgres so bad IDs always become 404, never 500.
  if (!isUuid(documentId)) return null;

  const [row] = await exec
    .select({
      doc: documents,
      share: shares.permission,
    })
    .from(documents)
    .leftJoin(
      shares,
      and(
        eq(shares.documentId, documents.id),
        eq(shares.granteeId, actor.id),
        // Revoked shares never grant access; checked live on every request.
        isNull(shares.revokedAt),
      ),
    )
    // Soft-deleted documents are invisible for access operations.
    .where(and(eq(documents.id, documentId), isNull(documents.deletedAt)))
    .limit(1);

  if (!row) return null;

  const access: Access = {
    isOwner: row.doc.ownerId === actor.id,
    isAdmin: actor.role === 'admin',
    share: row.share ?? null,
  };

  // Return null for strangers so non-existent and unauthorized docs produce identical 404s.
  return hasAnyRelationship(access) ? { doc: row.doc, access } : null;
}
