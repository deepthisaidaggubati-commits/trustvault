import { expect, request, test } from '@playwright/test';
import { getBaseURL, newUser, revokeDoc, shareDoc, uploadDoc } from './helpers';

test.describe('G2 Immediate Revocation (P5.4 / T-G2-01..06)', () => {
  test('T-G2-01 & T-G2-02: download/view/metadata/list stop immediately on revoke with zero delay', async () => {
    const alice = await newUser('g2-a');
    const bob = await newUser('g2-b');

    const docId = await uploadDoc(alice.ctx, {
      name: 'revocable.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Confidential before revoke', 'utf8'),
    });

    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);

    // Verify Bob has full access and sees it in shared list.
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);
    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      200,
    );
    const sharedBefore = (await (
      await bob.ctx.get('/api/documents?scope=shared')
    ).json()) as {
      documents: Array<{ id: string }>;
    };
    expect(sharedBefore.documents.some((d) => d.id === docId)).toBe(true);

    // Revoke and immediately retry the exact same endpoints without sleeping.
    expect(await revokeDoc(alice.ctx, docId, bob.userId)).toBe(204);

    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);
    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      404,
    );
    expect((await bob.ctx.get(`/api/documents/${docId}`)).status()).toBe(404);

    const sharedAfter = (await (
      await bob.ctx.get('/api/documents?scope=shared')
    ).json()) as {
      documents: Array<{ id: string }>;
    };
    expect(sharedAfter.documents.some((d) => d.id === docId)).toBe(false);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });

  test('T-G2-03 & T-G2-04: re-share as view and downgrade download->view enforce new level immediately', async () => {
    const alice = await newUser('g2-lvl-a');
    const bob = await newUser('g2-lvl-b');

    const docId = await uploadDoc(alice.ctx, {
      name: 'downgrade.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Permission transition payload', 'utf8'),
    });

    // T-G2-04: grant download -> downgrade to view -> download is immediately 403.
    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);

    expect(await shareDoc(alice.ctx, docId, bob.email, 'view')).toBe(200);
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(403);
    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      200,
    );

    // T-G2-03: revoke -> re-share as view -> view 200, download 403.
    expect(await revokeDoc(alice.ctx, docId, bob.userId)).toBe(204);
    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      404,
    );

    expect(await shareDoc(alice.ctx, docId, bob.email, 'view')).toBe(201);
    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      200,
    );
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(403);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });

  test('T-G2-05 & T-G2-06: captured cookie replay fails after revoke; double revoke returns 404', async () => {
    const alice = await newUser('g2-rep-a');
    const bob = await newUser('g2-rep-b');
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;

    const docId = await uploadDoc(alice.ctx, {
      name: 'replay-test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Session does not cache grants', 'utf8'),
    });

    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);

    // Replay captured Cookie header from before revoke.
    const replayCtx = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin, Cookie: bob.cookieHeader },
    });
    expect(
      (await replayCtx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);

    expect(await revokeDoc(alice.ctx, docId, bob.userId)).toBe(204);
    expect(
      (await replayCtx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);

    // T-G2-06: revoking a second time returns 404.
    expect(await revokeDoc(alice.ctx, docId, bob.userId)).toBe(404);

    await replayCtx.dispose();
    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });
});
