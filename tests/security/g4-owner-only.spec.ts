import { expect, test } from '@playwright/test';
import {
  newUser,
  randomEmail,
  revokeDoc,
  shareDoc,
  uploadDoc,
} from './helpers';

test.describe('G4 Owner-Only Control (P5.4 / T-G4-01..04, T-G4-06)', () => {
  test('T-G4-01, T-G4-02 & T-G4-04: strangers and grantees cannot share or revoke', async () => {
    const alice = await newUser('g4-a');
    const bob = await newUser('g4-b');
    const stranger = await newUser('g4-c');

    const docId = await uploadDoc(alice.ctx, {
      name: 'owner-only.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Owner controlled', 'utf8'),
    });

    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);

    // T-G4-01: stranger POST /shares on Alice's doc -> 404; no share created.
    expect(
      await shareDoc(stranger.ctx, docId, stranger.email, 'download'),
    ).toBe(404);
    expect((await stranger.ctx.get(`/api/documents/${docId}`)).status()).toBe(
      404,
    );

    // T-G4-02: stranger DELETE /shares/<B> on Alice's doc -> 404; Bob still has access.
    expect(await revokeDoc(stranger.ctx, docId, bob.userId)).toBe(404);
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);

    // T-G4-04: grantee Bob revoking self or others -> 403; Bob's share remains active.
    expect(await revokeDoc(bob.ctx, docId, bob.userId)).toBe(403);
    expect(await revokeDoc(bob.ctx, docId, stranger.userId)).toBe(403);
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
    await stranger.ctx.dispose();
  });

  test('T-G4-06: owner sharing with self returns 400; unknown email returns 404', async () => {
    const alice = await newUser('g4-self');
    const docId = await uploadDoc(alice.ctx, {
      name: 'self-share.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Self share test', 'utf8'),
    });

    expect(await shareDoc(alice.ctx, docId, alice.email, 'view')).toBe(400);
    expect(
      await shareDoc(alice.ctx, docId, randomEmail('nobody'), 'view'),
    ).toBe(404);

    await alice.ctx.dispose();
  });
});
