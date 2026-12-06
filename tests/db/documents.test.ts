import { randomBytes } from 'node:crypto';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { desc, eq } from 'drizzle-orm';
import { db, pool } from '@/server/db/client';
import { auditLog, documentBlobs, documents } from '@/server/db/schema';
import {
  deleteDocument,
  getDocumentForActor,
  listOwned,
  readDocumentContent,
  uploadDocument,
} from '@/server/services/documents';
import { signupUser } from '@/server/services/users';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

const TEST_META = { ip: '127.0.0.1', userAgent: 'vitest-docs-db' };

describe('documents service DB persistence, encryption, ownership, and audit (P4.4)', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('persists encrypted blobs, enforces ownership, audits view/download/delete, and purges blobs on delete', async () => {
    const aliceSignup = await signupUser(
      `doc-alice-${randomBytes(5).toString('hex')}@example.test`,
      `Alice!${randomBytes(12).toString('base64url')}`,
      TEST_META,
    );
    const bobSignup = await signupUser(
      `doc-bob-${randomBytes(5).toString('hex')}@example.test`,
      `Bob!${randomBytes(12).toString('base64url')}`,
      TEST_META,
    );

    const plaintext = Buffer.from('Secret TrustVault document body', 'utf8');
    const uploaded = await uploadDocument(
      aliceSignup.user,
      '../../secret-notes.txt',
      plaintext,
      TEST_META,
    );
    expect(uploaded.filename).toBe('secret-notes.txt');
    expect(uploaded.mimeType).toBe('text/plain');

    // Stored blob is encrypted (never equals plaintext).
    const [blob] = await db
      .select()
      .from(documentBlobs)
      .where(eq(documentBlobs.documentId, uploaded.id))
      .limit(1);
    expect(blob).toBeDefined();
    expect(blob!.ciphertext.equals(plaintext)).toBe(false);

    // Owner sees it in listOwned; stranger does not.
    const aliceList = await listOwned(aliceSignup.user);
    expect(aliceList.some((d) => d.id === uploaded.id)).toBe(true);
    const bobList = await listOwned(bobSignup.user);
    expect(bobList.some((d) => d.id === uploaded.id)).toBe(false);

    // Stranger gets not_found on metadata, content, and delete (and denial is audited).
    await expect(
      getDocumentForActor(bobSignup.user, uploaded.id, TEST_META),
    ).resolves.toEqual({
      kind: 'not_found',
    });
    await expect(
      readDocumentContent(bobSignup.user, uploaded.id, 'download', TEST_META),
    ).resolves.toEqual({ kind: 'not_found' });
    await expect(
      deleteDocument(bobSignup.user, uploaded.id, TEST_META),
    ).resolves.toEqual({
      kind: 'not_found',
    });

    // Owner reads decrypted content and creates document.view audit row.
    const readRes = await readDocumentContent(
      aliceSignup.user,
      uploaded.id,
      'view',
      TEST_META,
    );
    expect(readRes.kind).toBe('ok');
    if (readRes.kind === 'ok') {
      expect(readRes.bytes.equals(plaintext)).toBe(true);
    }

    // Owner deletes document: soft-delete keeps documents row + audit_log, purges document_blobs.
    const delRes = await deleteDocument(
      aliceSignup.user,
      uploaded.id,
      TEST_META,
    );
    expect(delRes).toEqual({ kind: 'ok' });

    const [docRow] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, uploaded.id))
      .limit(1);
    expect(docRow?.deletedAt).not.toBeNull();
    expect(docRow?.deletedBy).toBe(aliceSignup.user.id);

    const [blobAfterDelete] = await db
      .select()
      .from(documentBlobs)
      .where(eq(documentBlobs.documentId, uploaded.id))
      .limit(1);
    expect(blobAfterDelete).toBeUndefined();

    // Verify audit trail for this document includes upload, denied, view, delete.
    const docAudits = await db
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(eq(auditLog.documentId, uploaded.id))
      .orderBy(desc(auditLog.seq));
    const actions = docAudits.map((r) => r.action);
    expect(actions).toContain('document.upload');
    expect(actions).toContain('access.denied');
    expect(actions).toContain('document.view');
    expect(actions).toContain('document.delete');
  });

  it('fails closed when encrypted blob is corrupted in DB', async () => {
    const owner = await signupUser(
      `doc-corrupt-${randomBytes(5).toString('hex')}@example.test`,
      `Corrupt!${randomBytes(12).toString('base64url')}`,
      TEST_META,
    );

    const uploaded = await uploadDocument(
      owner.user,
      'integrity.txt',
      Buffer.from('Authentic content', 'utf8'),
      TEST_META,
    );

    const [blob] = await db
      .select()
      .from(documentBlobs)
      .where(eq(documentBlobs.documentId, uploaded.id))
      .limit(1);
    expect(blob).toBeDefined();

    const corrupted = Buffer.from(blob!.ciphertext);
    corrupted[0] = (corrupted[0] ?? 0) ^ 0xff;
    // trustvault_app deliberately lacks UPDATE on document_blobs, so replace the row via DELETE+INSERT.
    await db
      .delete(documentBlobs)
      .where(eq(documentBlobs.documentId, uploaded.id));
    await db.insert(documentBlobs).values({
      documentId: uploaded.id,
      ciphertext: corrupted,
      iv: blob!.iv,
      authTag: blob!.authTag,
    });

    await expect(
      readDocumentContent(owner.user, uploaded.id, 'download', TEST_META),
    ).rejects.toThrow();

    // Verify the failed decryption rolled back the document.download audit entry.
    const auditsAfterFail = await db
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(eq(auditLog.documentId, uploaded.id));
    expect(auditsAfterFail.map((a) => a.action)).not.toContain(
      'document.download',
    );
  });
});
