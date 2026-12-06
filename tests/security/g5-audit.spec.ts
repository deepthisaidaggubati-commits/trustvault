import { randomUUID } from 'node:crypto';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import {
  expect,
  request,
  test,
  type APIRequestContext,
} from '@playwright/test';
import { Client } from 'pg';
import { getBaseURL, newUser, revokeDoc, shareDoc, uploadDoc } from './helpers';

setDefaultAutoSelectFamilyAttemptTimeout(5000);

type AuditApiEntry = {
  seq: number;
  occurredAt: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  documentId: string | null;
  documentFilename: string | null;
  documentDeleted: boolean;
  targetUserId: string | null;
  targetUserEmail: string | null;
  outcome: 'success' | 'denied' | 'failure';
};

async function getAuditEntries(
  ctx: APIRequestContext,
  url: string,
): Promise<AuditApiEntry[]> {
  const res = await ctx.get(url);
  expect(res.status()).toBe(200);
  expect(res.headers()['cache-control']).toContain('no-store');
  const body = (await res.json()) as {
    entries: AuditApiEntry[];
    nextCursor: number | null;
  };
  return body.entries;
}

async function promoteUserToAdmin(email: string): Promise<void> {
  const ownerUrl = process.env.DATABASE_URL_OWNER;
  if (!ownerUrl) {
    throw new Error('DATABASE_URL_OWNER is required');
  }
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    const res = await client.query(
      "UPDATE users SET role = 'admin' WHERE email = $1",
      [email],
    );
    if (res.rowCount !== 1) {
      throw new Error(
        `Expected 1 row promoted for ${email}, got ${res.rowCount}`,
      );
    }
  } finally {
    await client.end();
  }
}

async function demoteTestUser(email: string): Promise<void> {
  const ownerUrl = process.env.DATABASE_URL_OWNER;
  if (!ownerUrl) return;
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await client.query("UPDATE users SET role = 'user' WHERE email = $1", [
      email,
    ]);
  } finally {
    await client.end();
  }
}

test.describe('G5 Audit Trail & Admin Authorization (P6.5)', () => {
  test('T-AUTH-09 (audit), T-G1-04 (/audit) & T-G5-02: auth, read-only methods (405), and non-admin 403', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const anon = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });
    const fakeId = randomUUID();

    // T-AUTH-09: unauthenticated audit endpoints return 401.
    expect((await anon.get('/api/audit')).status()).toBe(401);
    expect((await anon.get(`/api/documents/${fakeId}/audit`)).status()).toBe(
      401,
    );
    expect((await anon.get('/api/admin/audit/verify')).status()).toBe(401);
    await anon.dispose();

    const alice = await newUser('g5-auth-a');
    const bob = await newUser('g5-auth-b');
    const stranger = await newUser('g5-auth-c');

    const docId = await uploadDoc(alice.ctx, {
      name: 'audit-acl.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('audit access control', 'utf8'),
    });
    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);

    // T-G1-04: stranger gets 404 on document audit; grantee gets 403.
    expect(
      (await stranger.ctx.get(`/api/documents/${docId}/audit`)).status(),
    ).toBe(404);
    expect((await bob.ctx.get(`/api/documents/${docId}/audit`)).status()).toBe(
      403,
    );

    // Server-side non-admin enforcement on /api/admin/audit/verify and /admin page.
    expect((await alice.ctx.get('/api/admin/audit/verify')).status()).toBe(403);
    const nonAdminPage = await alice.ctx.get('/admin');
    expect(nonAdminPage.status()).toBe(200);
    const nonAdminHtml = await nonAdminPage.text();
    expect(nonAdminHtml).toContain('Access denied');
    expect(nonAdminHtml).not.toContain('Head SHA-256 hash');

    // T-G5-02: PUT / PATCH / DELETE (and POST) on audit endpoints return 405.
    const endpoints = [
      '/api/audit',
      `/api/documents/${docId}/audit`,
      '/api/admin/audit/verify',
    ];
    for (const ep of endpoints) {
      const [putRes, patchRes, delRes, postRes] = await Promise.all([
        alice.ctx.put(ep),
        alice.ctx.patch(ep),
        alice.ctx.delete(ep),
        alice.ctx.post(ep),
      ]);
      expect(putRes.status()).toBe(405);
      expect(patchRes.status()).toBe(405);
      expect(delRes.status()).toBe(405);
      expect(postRes.status()).toBe(405);
    }

    await alice.ctx.dispose();
    await bob.ctx.dispose();
    await stranger.ctx.dispose();
  });

  test('T-G5-01 & T-G5-08: every action creates exactly +1 scoped audit entry with valid metadata', async () => {
    // Runs 20+ sequential HTTP/DB round-trips across all 12 audit actions.
    test.slow();
    const alice = await newUser('g5-evt-a');
    const bob = await newUser('g5-evt-b');
    const stranger = await newUser('g5-evt-c');

    // 1. Signup created exactly 1 user.signup entry for Alice.
    const afterSignup = await getAuditEntries(alice.ctx, '/api/audit');
    expect(afterSignup).toHaveLength(1);
    expect(afterSignup[0]).toMatchObject({
      action: 'user.signup',
      actorId: alice.userId,
      outcome: 'success',
      documentId: null,
    });

    // 2. Upload -> +1 document.upload
    const docId = await uploadDoc(alice.ctx, {
      name: 'exactly-once.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('audit trail integrity', 'utf8'),
    });
    let docEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(docEntries).toHaveLength(1);
    expect(docEntries[0]).toMatchObject({
      action: 'document.upload',
      actorId: alice.userId,
      documentId: docId,
      outcome: 'success',
    });

    // 3. Share grant -> +1 share.grant
    expect(await shareDoc(alice.ctx, docId, bob.email, 'view')).toBe(201);
    let nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'share.grant',
      actorId: alice.userId,
      documentId: docId,
      targetUserId: bob.userId,
      outcome: 'success',
    });
    docEntries = nextDocEntries;

    // 4. Share update -> +1 share.update
    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(200);
    nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'share.update',
      actorId: alice.userId,
      documentId: docId,
      targetUserId: bob.userId,
      outcome: 'success',
    });
    docEntries = nextDocEntries;

    // 5. Bob views -> +1 document.view
    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      200,
    );
    nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'document.view',
      actorId: bob.userId,
      documentId: docId,
      outcome: 'success',
    });
    docEntries = nextDocEntries;

    // 6. Bob downloads -> +1 document.download
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);
    nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'document.download',
      actorId: bob.userId,
      documentId: docId,
      outcome: 'success',
    });
    docEntries = nextDocEntries;

    // 7. Alice revokes -> +1 share.revoke
    expect(await revokeDoc(alice.ctx, docId, bob.userId)).toBe(204);
    nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'share.revoke',
      actorId: alice.userId,
      documentId: docId,
      targetUserId: bob.userId,
      outcome: 'success',
    });
    docEntries = nextDocEntries;

    // 8. Bob retries revoked download (404) -> +1 access.denied
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);
    nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'access.denied',
      actorId: bob.userId,
      documentId: docId,
      outcome: 'denied',
    });
    docEntries = nextDocEntries;

    // 9. Alice deletes doc -> +1 document.delete; owner STILL sees full audit history.
    expect((await alice.ctx.delete(`/api/documents/${docId}`)).status()).toBe(
      204,
    );
    nextDocEntries = await getAuditEntries(
      alice.ctx,
      `/api/documents/${docId}/audit`,
    );
    expect(nextDocEntries).toHaveLength(docEntries.length + 1);
    expect(nextDocEntries[0]).toMatchObject({
      action: 'document.delete',
      actorId: alice.userId,
      documentId: docId,
      documentDeleted: true,
      outcome: 'success',
    });

    // T-G5-08: Owner scoping — Alice does not see Bob's doc/signup, stranger sees none of Alice's.
    const bobPrivateDocId = await uploadDoc(bob.ctx, {
      name: 'bob-private.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('bob secret', 'utf8'),
    });
    const aliceFeedBeforeAuth = await getAuditEntries(alice.ctx, '/api/audit');
    expect(
      aliceFeedBeforeAuth.some((e) => e.documentId === bobPrivateDocId),
    ).toBe(false);
    expect(
      aliceFeedBeforeAuth.some(
        (e) => e.action === 'user.signup' && e.actorId === bob.userId,
      ),
    ).toBe(false);
    const strangerFeed = await getAuditEntries(stranger.ctx, '/api/audit');
    expect(strangerFeed.some((e) => e.documentId === docId)).toBe(false);

    // Filter query returns only requested action type.
    const uploadsOnly = await getAuditEntries(
      alice.ctx,
      '/api/audit?action=document.upload',
    );
    expect(uploadsOnly).toHaveLength(1);
    expect(uploadsOnly[0]?.documentId).toBe(docId);

    // 10. Auth events on Alice: failed login (+1 user.login_failed), logout (+1 user.logout), login (+1 user.login).
    const beforeFailedLoginCount = aliceFeedBeforeAuth.length;
    const failedLogin = await alice.ctx.post('/api/auth/login', {
      data: { email: alice.email, password: 'WrongPassword123!' },
    });
    expect(failedLogin.status()).toBe(401);
    const afterFailedLogin = await getAuditEntries(alice.ctx, '/api/audit');
    expect(afterFailedLogin).toHaveLength(beforeFailedLoginCount + 1);
    expect(afterFailedLogin[0]).toMatchObject({
      action: 'user.login_failed',
      actorId: alice.userId,
      outcome: 'failure',
    });

    expect((await alice.ctx.post('/api/auth/logout')).status()).toBe(204);
    expect(
      (
        await alice.ctx.post('/api/auth/login', {
          data: { email: alice.email, password: alice.password },
        })
      ).status(),
    ).toBe(200);
    const afterReLogin = await getAuditEntries(alice.ctx, '/api/audit');
    expect(afterReLogin).toHaveLength(afterFailedLogin.length + 2);
    expect(afterReLogin[0]).toMatchObject({
      action: 'user.login',
      actorId: alice.userId,
      outcome: 'success',
    });
    expect(afterReLogin[1]).toMatchObject({
      action: 'user.logout',
      actorId: alice.userId,
      outcome: 'success',
    });

    await alice.ctx.dispose();
    await bob.ctx.dispose();
    await stranger.ctx.dispose();
  });

  test('T-G1-07, T-G4-05 & T-G5-08 (admin): admin verifies chain, cannot read content (403), and admin actions audit as admin', async () => {
    test.skip(
      !process.env.DATABASE_URL_OWNER,
      'DATABASE_URL_OWNER is absent (for example during prod verification), skipping ephemeral admin bootstrap tests',
    );
    test.slow();

    const admin = await newUser('g5-admin');
    const alice = await newUser('g5-adm-a');
    const bob = await newUser('g5-adm-b');

    try {
      await promoteUserToAdmin(admin.email);

      // Role is read fresh from DB on every request, so admin sees elevated role immediately.
      const meRes = await admin.ctx.get('/api/auth/me');
      expect(meRes.status()).toBe(200);
      expect((await meRes.json()) as { role: string }).toMatchObject({
        role: 'admin',
      });

      const docId = await uploadDoc(alice.ctx, {
        name: 'admin-boundary.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('confidential bytes hidden from admins', 'utf8'),
      });
      expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);

      // T-G1-07: admin gets metadata (200) and /audit (200), but 403 on /view and /download.
      expect((await admin.ctx.get(`/api/documents/${docId}`)).status()).toBe(
        200,
      );
      expect(
        (await admin.ctx.get(`/api/documents/${docId}/view`)).status(),
      ).toBe(403);
      expect(
        (await admin.ctx.get(`/api/documents/${docId}/download`)).status(),
      ).toBe(403);

      // T-G5-08 (admin): admin sees all system events and can verify chain via API and /admin page.
      const adminFeed = await getAuditEntries(admin.ctx, '/api/audit');
      expect(
        adminFeed.some(
          (e) => e.action === 'document.upload' && e.documentId === docId,
        ),
      ).toBe(true);
      expect(
        adminFeed.some(
          (e) => e.action === 'user.signup' && e.actorId === alice.userId,
        ),
      ).toBe(true);

      const verifyRes = await admin.ctx.get('/api/admin/audit/verify');
      expect(verifyRes.status()).toBe(200);
      const verifyBody = (await verifyRes.json()) as {
        valid: boolean;
        checked: number;
        firstInvalidSeq: number | null;
        headHash: string;
      };
      expect(verifyBody.valid).toBe(true);
      expect(verifyBody.checked).toBeGreaterThan(0);
      expect(verifyBody.firstInvalidSeq).toBeNull();
      expect(verifyBody.headHash).toMatch(/^[0-9a-f]{64}$/);

      const adminPageRes = await admin.ctx.get('/admin');
      expect(adminPageRes.status()).toBe(200);
      const adminHtml = await adminPageRes.text();
      expect(adminHtml).toContain('Audit chain integrity');
      expect(adminHtml).toContain(verifyBody.headHash);

      // T-G4-05: admin revokes Bob's share and deletes Alice's doc; both record actor = admin.
      expect(await revokeDoc(admin.ctx, docId, bob.userId)).toBe(204);
      expect(
        (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
      ).toBe(404);
      expect((await admin.ctx.delete(`/api/documents/${docId}`)).status()).toBe(
        204,
      );

      const docAuditAfterAdmin = await getAuditEntries(
        admin.ctx,
        `/api/documents/${docId}/audit`,
      );
      const adminDeleteEntry = docAuditAfterAdmin.find(
        (e) => e.action === 'document.delete',
      );
      const adminRevokeEntry = docAuditAfterAdmin.find(
        (e) => e.action === 'share.revoke',
      );
      expect(adminRevokeEntry).toMatchObject({
        actorId: admin.userId,
        documentId: docId,
        targetUserId: bob.userId,
        outcome: 'success',
      });
      expect(adminDeleteEntry).toMatchObject({
        actorId: admin.userId,
        documentId: docId,
        outcome: 'success',
      });
    } finally {
      await demoteTestUser(admin.email);
      await admin.ctx.dispose();
      await alice.ctx.dispose();
      await bob.ctx.dispose();
    }
  });
});
