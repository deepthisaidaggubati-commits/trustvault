import { randomBytes } from 'node:crypto';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { and, eq, isNull } from 'drizzle-orm';
import { db, pool } from '@/server/db/client';
import { auditLog, shares } from '@/server/db/schema';
import { uploadDocument } from '@/server/services/documents';
import {
  listShares,
  revokeShare,
  shareDocument,
} from '@/server/services/shares';
import { signupUser } from '@/server/services/users';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

const META = { ip: '127.0.0.1', userAgent: 'vitest-shares-db' };

describe('shares service DB persistence, updates, revoke & audit (P5.1)', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('supports grant -> update -> unchanged -> revoke -> re-grant with exact audit entries', async () => {
    const alice = await signupUser(
      `sh-alice-${randomBytes(5).toString('hex')}@example.test`,
      `Alice!${randomBytes(12).toString('base64url')}`,
      META,
    );
    const bob = await signupUser(
      `sh-bob-${randomBytes(5).toString('hex')}@example.test`,
      `Bob!${randomBytes(12).toString('base64url')}`,
      META,
    );

    const doc = await uploadDocument(
      alice.user,
      'shared.txt',
      Buffer.from('hello', 'utf8'),
      META,
    );

    // Grant view.
    const grantRes = await shareDocument(
      alice.user,
      doc.id,
      { email: bob.user.email, permission: 'view' },
      META,
    );
    expect(grantRes.kind).toBe('created');

    // Unchanged permission does not write another audit entry.
    const sameRes = await shareDocument(
      alice.user,
      doc.id,
      { email: bob.user.email, permission: 'view' },
      META,
    );
    expect(sameRes.kind).toBe('unchanged');

    // Update view -> download.
    const updRes = await shareDocument(
      alice.user,
      doc.id,
      { email: bob.user.email, permission: 'download' },
      META,
    );
    expect(updRes.kind).toBe('updated');

    // Grantee cannot list or revoke shares.
    await expect(listShares(bob.user, doc.id, META)).resolves.toEqual({
      kind: 'forbidden',
    });
    await expect(
      revokeShare(bob.user, doc.id, bob.user.id, META),
    ).resolves.toEqual({
      kind: 'forbidden',
    });

    // Revoke succeeds once, second revoke returns share_not_found.
    await expect(
      revokeShare(alice.user, doc.id, bob.user.id, META),
    ).resolves.toEqual({
      kind: 'ok',
    });
    await expect(
      revokeShare(alice.user, doc.id, bob.user.id, META),
    ).resolves.toEqual({
      kind: 'share_not_found',
    });

    // Re-share after revoke works cleanly because partial unique index filters revoked_at IS NULL.
    const regrant = await shareDocument(
      alice.user,
      doc.id,
      { email: bob.user.email, permission: 'view' },
      META,
    );
    expect(regrant.kind).toBe('created');

    const active = await listShares(alice.user, doc.id, META);
    expect(active.kind).toBe('ok');
    if (active.kind === 'ok') {
      expect(active.shares).toHaveLength(1);
      expect(active.shares[0]?.permission).toBe('view');
    }

    const audits = await db
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(eq(auditLog.documentId, doc.id));
    const actions = audits.map((a) => a.action);
    expect(actions.filter((a) => a === 'share.grant')).toHaveLength(2);
    expect(actions.filter((a) => a === 'share.update')).toHaveLength(1);
    expect(actions.filter((a) => a === 'share.revoke')).toHaveLength(1);
  });

  it('T-G5-10: shareDocument fails closed and leaves no share row when audit insert throws', async () => {
    const alice = await signupUser(
      `sh-fail-a-${randomBytes(5).toString('hex')}@example.test`,
      `Alice!${randomBytes(12).toString('base64url')}`,
      META,
    );
    const bob = await signupUser(
      `sh-fail-b-${randomBytes(5).toString('hex')}@example.test`,
      `Bob!${randomBytes(12).toString('base64url')}`,
      META,
    );
    const doc = await uploadDocument(
      alice.user,
      'fail-closed.txt',
      Buffer.from('must rollback on audit failure', 'utf8'),
      META,
    );

    const failingExecutor: Pick<typeof db, 'transaction'> = {
      transaction(cb) {
        return db.transaction(async (tx) => {
          const proxiedTx = new Proxy(tx, {
            get(target, prop, receiver) {
              if (prop === 'insert') {
                return (table: unknown) => {
                  if (table === auditLog) {
                    throw new Error('simulated audit insert failure');
                  }
                  return target.insert(table as never);
                };
              }
              return Reflect.get(target, prop, receiver);
            },
          });
          return cb(proxiedTx);
        });
      },
    };

    await expect(
      shareDocument(
        alice.user,
        doc.id,
        { email: bob.user.email, permission: 'download' },
        META,
        failingExecutor,
      ),
    ).rejects.toThrow(/simulated audit insert failure/);

    const activeShares = await db
      .select({ id: shares.id })
      .from(shares)
      .where(
        and(
          eq(shares.documentId, doc.id),
          eq(shares.granteeId, bob.user.id),
          isNull(shares.revokedAt),
        ),
      );
    expect(activeShares).toHaveLength(0);
  });
});
