import { expect, test } from '@playwright/test';
import { newUser, shareDoc, uploadDoc } from './helpers';

test.describe('G3 Permission Levels (P5.4 / T-G3-01..05)', () => {
  test('T-G3-01 & T-G3-05: view-only allows inline /view and refuses /download with 403; attachment vs inline', async () => {
    const alice = await newUser('g3-a');
    const bob = await newUser('g3-b');

    const docId = await uploadDoc(alice.ctx, {
      name: 'levels.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Permission matrix check', 'utf8'),
    });

    expect(await shareDoc(alice.ctx, docId, bob.email, 'view')).toBe(201);

    const viewRes = await bob.ctx.get(`/api/documents/${docId}/view`);
    expect(viewRes.status()).toBe(200);
    expect(viewRes.headers()['content-disposition']).toMatch(/^inline;/);

    const dlRes = await bob.ctx.get(`/api/documents/${docId}/download`);
    expect(dlRes.status()).toBe(403);

    // Owner download has attachment disposition.
    const ownerDl = await alice.ctx.get(`/api/documents/${docId}/download`);
    expect(ownerDl.status()).toBe(200);
    expect(ownerDl.headers()['content-disposition']).toMatch(/^attachment;/);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });

  test('T-G3-02, T-G3-03 & T-G3-04: grantees cannot self-escalate, re-share, or delete', async () => {
    const alice = await newUser('g3-esc-a');
    const bob = await newUser('g3-esc-b');
    const charlie = await newUser('g3-esc-c');

    const docId = await uploadDoc(alice.ctx, {
      name: 'locked.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('No grantee escalation', 'utf8'),
    });

    // T-G3-02: view-only Bob tries to upgrade himself to download -> 403.
    expect(await shareDoc(alice.ctx, docId, bob.email, 'view')).toBe(201);
    expect(await shareDoc(bob.ctx, docId, bob.email, 'download')).toBe(403);
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(403);

    // T-G3-03: download-level Bob tries to share with Charlie -> 403; Charlie still 404.
    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(200);
    expect(await shareDoc(bob.ctx, docId, charlie.email, 'view')).toBe(403);
    expect((await charlie.ctx.get(`/api/documents/${docId}`)).status()).toBe(
      404,
    );
    expect(
      (await charlie.ctx.get(`/api/documents/${docId}/view`)).status(),
    ).toBe(404);

    // T-G3-04: grantee Bob tries DELETE -> 403; Alice still accesses 200.
    expect((await bob.ctx.delete(`/api/documents/${docId}`)).status()).toBe(
      403,
    );
    expect(
      (await alice.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);

    // Invalid permission value (e.g. "owner") rejected with 400.
    const invalidPerm = await alice.ctx.post(`/api/documents/${docId}/shares`, {
      data: { email: charlie.email, permission: 'owner' },
    });
    expect(invalidPerm.status()).toBe(400);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
    await charlie.ctx.dispose();
  });
});
