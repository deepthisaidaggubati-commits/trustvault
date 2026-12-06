import { randomBytes } from 'node:crypto';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '@/server/db/client';
import {
  listForActor,
  listForDocument,
  verifyChain,
} from '@/server/services/audit';
import { deleteDocument, uploadDocument } from '@/server/services/documents';
import { shareDocument } from '@/server/services/shares';
import { signupUser } from '@/server/services/users';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

const META = { ip: '127.0.0.1', userAgent: 'vitest-audit-service' };

describe('audit read and verify services (P6.1)', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('scopes listForDocument (including soft-deleted owner history), listForActor, and verifyChain', async () => {
    const alice = await signupUser(
      `aud-alice-${randomBytes(5).toString('hex')}@example.test`,
      `Alice!${randomBytes(12).toString('base64url')}`,
      META,
    );
    const bob = await signupUser(
      `aud-bob-${randomBytes(5).toString('hex')}@example.test`,
      `Bob!${randomBytes(12).toString('base64url')}`,
      META,
    );
    const stranger = await signupUser(
      `aud-str-${randomBytes(5).toString('hex')}@example.test`,
      `Str!${randomBytes(12).toString('base64url')}`,
      META,
    );

    const doc = await uploadDocument(
      alice.user,
      'audit-target.txt',
      Buffer.from('audit payload', 'utf8'),
      META,
    );
    const strangerDoc = await uploadDocument(
      stranger.user,
      'stranger-secret.txt',
      Buffer.from('not for alice', 'utf8'),
      META,
    );

    await shareDocument(
      alice.user,
      doc.id,
      { email: bob.user.email, permission: 'view' },
      META,
    );

    // Active grantee is forbidden (403); stranger is not_found (404).
    await expect(listForDocument(bob.user, doc.id, {}, META)).resolves.toEqual({
      kind: 'forbidden',
    });
    await expect(
      listForDocument(stranger.user, doc.id, {}, META),
    ).resolves.toEqual({
      kind: 'not_found',
    });

    // Owner sees upload, share.grant, and denied audit attempts on doc.
    const ownerDocAudit = await listForDocument(alice.user, doc.id, {}, META);
    expect(ownerDocAudit.kind).toBe('ok');
    if (ownerDocAudit.kind === 'ok') {
      const actions = ownerDocAudit.entries.map((e) => e.action);
      expect(actions).toContain('document.upload');
      expect(actions).toContain('share.grant');
      expect(actions).toContain('access.denied');
    }

    // After soft-delete, owner STILL sees full audit history, while former grantee gets not_found (404).
    await expect(deleteDocument(alice.user, doc.id, META)).resolves.toEqual({
      kind: 'ok',
    });
    const afterDeleteOwner = await listForDocument(
      alice.user,
      doc.id,
      {},
      META,
    );
    expect(afterDeleteOwner.kind).toBe('ok');
    if (afterDeleteOwner.kind === 'ok') {
      expect(afterDeleteOwner.entries.map((e) => e.action)).toContain(
        'document.delete',
      );
      expect(afterDeleteOwner.entries[0]?.documentDeleted).toBe(true);
    }
    await expect(listForDocument(bob.user, doc.id, {}, META)).resolves.toEqual({
      kind: 'not_found',
    });

    // listForActor for Alice includes her auth events and all events on her docs
    // (including stranger's denied probe), but never stranger's auth or stranger's doc events.
    const aliceFeed = await listForActor(alice.user, {});
    expect(
      aliceFeed.entries.some(
        (e) => e.action === 'user.signup' && e.actorId === stranger.user.id,
      ),
    ).toBe(false);
    expect(aliceFeed.entries.some((e) => e.documentId === strangerDoc.id)).toBe(
      false,
    );
    expect(
      aliceFeed.entries.some(
        (e) =>
          e.action === 'access.denied' &&
          e.actorId === stranger.user.id &&
          e.documentId === doc.id,
      ),
    ).toBe(true);
    expect(aliceFeed.entries.some((e) => e.action === 'user.signup')).toBe(
      true,
    );
    expect(aliceFeed.entries.some((e) => e.documentId === doc.id)).toBe(true);

    // Non-admin cannot verify chain via verifyChain; admin-scoped actor succeeds.
    await expect(verifyChain(alice.user, META)).resolves.toEqual({
      kind: 'forbidden',
    });
    const adminActor = { ...alice.user, role: 'admin' as const };
    const adminFeed = await listForActor(adminActor, {});
    expect(
      adminFeed.entries.some(
        (e) => e.action === 'user.signup' && e.actorId === stranger.user.id,
      ),
    ).toBe(true);
    expect(adminFeed.entries.some((e) => e.documentId === strangerDoc.id)).toBe(
      true,
    );
    const verified = await verifyChain(adminActor, META);
    expect(verified.kind).toBe('ok');
    if (verified.kind === 'ok') {
      expect(verified.valid).toBe(true);
      expect(verified.checked).toBeGreaterThan(0);
      expect(verified.firstInvalidSeq).toBeNull();
      expect(verified.headHash).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});
