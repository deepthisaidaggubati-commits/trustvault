import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { isUuid } from '@/lib/validation';
import { type CurrentUser } from '@/server/auth/session';
import { can } from '@/server/authz/policy';
import { resolveAccess } from '@/server/authz/resolve-access';
import { db } from '@/server/db/client';
import { documentBlobs, documents, shares, users } from '@/server/db/schema';
import { decryptFile, encryptFile } from '@/server/security/file-crypto';
import { type RequestMeta } from '@/server/security/request-meta';
import { validateUploadedFile } from '@/server/security/upload-validation';
import { recordAudit } from '@/server/services/audit';

export type OwnedDocumentSummary = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: Date;
  shareCount: number;
};

export type SharedDocumentSummary = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  createdAt: Date;
  ownerEmail: string;
  permission: 'view' | 'download';
  grantedAt: Date;
};

export type DocumentMetadataResult =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | {
      kind: 'ok';
      doc: {
        id: string;
        filename: string;
        mimeType: string;
        sizeBytes: number;
        sha256: string;
        createdAt: Date;
        ownerEmail: string;
      };
      myAccess: {
        isOwner: boolean;
        isAdmin: boolean;
        share: 'view' | 'download' | null;
        canView: boolean;
        canDownload: boolean;
        canManage: boolean;
      };
    };

export type DocumentContentResult =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }
  | {
      kind: 'ok';
      doc: {
        id: string;
        filename: string;
        mimeType: string;
      };
      bytes: Buffer;
    };

export type DeleteDocumentResult =
  { kind: 'not_found' } | { kind: 'forbidden' } | { kind: 'ok' };

export async function uploadDocument(
  actor: CurrentUser,
  rawFilename: string,
  rawBytes: Buffer,
  meta: RequestMeta,
) {
  const validated = await validateUploadedFile(rawFilename, rawBytes);
  // Generate a server-controlled UUID; client filenames or paths are never used as storage keys.
  const documentId = randomUUID();
  const encrypted = encryptFile(validated.bytes, documentId);

  await db.transaction(async (tx) => {
    await tx.insert(documents).values({
      id: documentId,
      ownerId: actor.id,
      filename: validated.filename,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      sha256: validated.sha256,
    });

    await tx.insert(documentBlobs).values({
      documentId,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
    });

    await recordAudit(tx, {
      actor: { id: actor.id, email: actor.email },
      action: 'document.upload',
      documentId,
      outcome: 'success',
      meta,
      details: {
        filename: validated.filename,
        size: validated.sizeBytes,
        sha256: validated.sha256,
      },
    });
  });

  return {
    id: documentId,
    filename: validated.filename,
    mimeType: validated.mimeType,
    sizeBytes: validated.sizeBytes,
    sha256: validated.sha256,
  };
}

export async function listOwned(
  actor: CurrentUser,
): Promise<OwnedDocumentSummary[]> {
  const rows = await db
    .select({
      id: documents.id,
      filename: documents.filename,
      mimeType: documents.mimeType,
      sizeBytes: documents.sizeBytes,
      sha256: documents.sha256,
      createdAt: documents.createdAt,
      shareCount: sql<number>`count(${shares.id})::int`,
    })
    .from(documents)
    .leftJoin(
      shares,
      and(eq(shares.documentId, documents.id), isNull(shares.revokedAt)),
    )
    .where(and(eq(documents.ownerId, actor.id), isNull(documents.deletedAt)))
    .groupBy(documents.id)
    .orderBy(desc(documents.createdAt));

  return rows;
}

export async function listSharedWithMe(
  actor: CurrentUser,
): Promise<SharedDocumentSummary[]> {
  const rows = await db
    .select({
      id: documents.id,
      filename: documents.filename,
      mimeType: documents.mimeType,
      sizeBytes: documents.sizeBytes,
      sha256: documents.sha256,
      createdAt: documents.createdAt,
      ownerEmail: users.email,
      permission: shares.permission,
      grantedAt: shares.grantedAt,
    })
    .from(shares)
    .innerJoin(documents, eq(documents.id, shares.documentId))
    .innerJoin(users, eq(users.id, documents.ownerId))
    .where(
      and(
        eq(shares.granteeId, actor.id),
        isNull(shares.revokedAt),
        isNull(documents.deletedAt),
      ),
    )
    .orderBy(desc(shares.grantedAt));

  return rows;
}

export async function getDocumentForActor(
  actor: CurrentUser,
  documentId: string,
  meta: RequestMeta,
): Promise<DocumentMetadataResult> {
  const resolved = await resolveAccess(db, actor, documentId);
  if (!resolved) {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId: isUuid(documentId) ? documentId : null,
      details: {
        attempted: 'read_metadata',
        reason: 'not_found',
        ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }),
      },
    });
    return { kind: 'not_found' };
  }

  if (!can(resolved.access, 'read_metadata')) {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId,
      details: { attempted: 'read_metadata', reason: 'forbidden' },
    });
    return { kind: 'forbidden' };
  }

  const [owner] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, resolved.doc.ownerId))
    .limit(1);

  return {
    kind: 'ok',
    doc: {
      id: resolved.doc.id,
      filename: resolved.doc.filename,
      mimeType: resolved.doc.mimeType,
      sizeBytes: resolved.doc.sizeBytes,
      sha256: resolved.doc.sha256,
      createdAt: resolved.doc.createdAt,
      ownerEmail: owner?.email ?? 'unknown',
    },
    myAccess: {
      isOwner: resolved.access.isOwner,
      isAdmin: resolved.access.isAdmin,
      share: resolved.access.share,
      canView: can(resolved.access, 'view'),
      canDownload: can(resolved.access, 'download'),
      canManage: can(resolved.access, 'manage'),
    },
  };
}

export async function readDocumentContent(
  actor: CurrentUser,
  documentId: string,
  mode: 'view' | 'download',
  meta: RequestMeta,
): Promise<DocumentContentResult> {
  const result = await db.transaction(async (tx) => {
    const resolved = await resolveAccess(tx, actor, documentId);
    if (!resolved) return { kind: 'not_found' as const };
    if (!can(resolved.access, mode)) return { kind: 'forbidden' as const };

    // Record audit inside the transaction first: if audit fails, no bytes are served.
    await recordAudit(tx, {
      actor: { id: actor.id, email: actor.email },
      action: mode === 'view' ? 'document.view' : 'document.download',
      documentId,
      outcome: 'success',
      meta,
    });

    const [blob] = await tx
      .select()
      .from(documentBlobs)
      .where(eq(documentBlobs.documentId, documentId))
      .limit(1);

    if (!blob) {
      throw new Error('Document blob missing');
    }

    return {
      kind: 'ok' as const,
      doc: {
        id: resolved.doc.id,
        filename: resolved.doc.filename,
        mimeType: resolved.doc.mimeType,
      },
      bytes: decryptFile(blob, documentId),
    };
  });

  if (result.kind !== 'ok') {
    // Recorded outside the rolled-back transaction so denials persist reliably.
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId: isUuid(documentId) ? documentId : null,
      details: {
        attempted: mode,
        reason: result.kind,
        ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }),
      },
    });
  }

  return result;
}

export async function deleteDocument(
  actor: CurrentUser,
  documentId: string,
  meta: RequestMeta,
): Promise<DeleteDocumentResult> {
  const result = await db.transaction(async (tx) => {
    const resolved = await resolveAccess(tx, actor, documentId);
    if (!resolved) return { kind: 'not_found' as const };
    if (!can(resolved.access, 'manage')) return { kind: 'forbidden' as const };

    const [softDeleted] = await tx
      .update(documents)
      .set({ deletedAt: new Date(), deletedBy: actor.id })
      .where(and(eq(documents.id, documentId), isNull(documents.deletedAt)))
      .returning({ id: documents.id });

    if (!softDeleted) return { kind: 'not_found' as const };

    // Purge encrypted bytes while keeping the soft-deleted documents row for audit readability.
    await tx
      .delete(documentBlobs)
      .where(eq(documentBlobs.documentId, documentId));

    const revoked = await tx
      .update(shares)
      .set({ revokedAt: new Date(), revokedBy: actor.id })
      .where(and(eq(shares.documentId, documentId), isNull(shares.revokedAt)))
      .returning({ id: shares.id });

    await recordAudit(tx, {
      actor: { id: actor.id, email: actor.email },
      action: 'document.delete',
      documentId,
      outcome: 'success',
      meta,
      details: {
        filename: resolved.doc.filename,
        revokedShares: revoked.length,
      },
    });

    return { kind: 'ok' as const };
  });

  if (result.kind !== 'ok') {
    await recordAudit(db, {
      actor: { id: actor.id, email: actor.email },
      action: 'access.denied',
      outcome: 'denied',
      meta,
      documentId: isUuid(documentId) ? documentId : null,
      details: {
        attempted: 'delete',
        reason: result.kind,
        ...(isUuid(documentId) ? {} : { rawId: documentId.slice(0, 64) }),
      },
    });
  }

  return result;
}
