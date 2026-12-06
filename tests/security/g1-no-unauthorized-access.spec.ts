import { randomUUID } from 'node:crypto';
import { expect, request, test } from '@playwright/test';
import { getBaseURL, newUser, shareDoc, uploadDoc } from './helpers';

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n',
  'utf8',
);

test.describe('G1 No Unauthorized Access & G4 Owner-Only Delete (P4.7)', () => {
  test('T-AUTH-09 (documents): unauthenticated document endpoints return 401', async () => {
    const baseURL = getBaseURL();
    const origin = new URL(baseURL).origin;
    const anon = await request.newContext({
      baseURL,
      extraHTTPHeaders: { Origin: origin },
    });
    const fakeId = randomUUID();

    expect((await anon.get('/api/documents')).status()).toBe(401);
    expect(
      (
        await anon.post('/api/documents', {
          multipart: {
            file: {
              name: 'a.txt',
              mimeType: 'text/plain',
              buffer: Buffer.from('hi', 'utf8'),
            },
          },
        })
      ).status(),
    ).toBe(401);
    expect((await anon.get(`/api/documents/${fakeId}`)).status()).toBe(401);
    expect((await anon.get(`/api/documents/${fakeId}/view`)).status()).toBe(
      401,
    );
    expect((await anon.get(`/api/documents/${fakeId}/download`)).status()).toBe(
      401,
    );
    expect((await anon.delete(`/api/documents/${fakeId}`)).status()).toBe(401);

    await anon.dispose();
  });

  test('T-G1-01 & T-G1-02: new upload is private; stranger gets 404 and sees nothing in lists', async () => {
    const alice = await newUser('g1-alice');
    const bob = await newUser('g1-bob');

    const docId = await uploadDoc(alice.ctx, {
      name: 'alice-confidential.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Top secret payroll notes', 'utf8'),
    });

    // Stranger gets uniform 404 on metadata, view, and download.
    const metaRes = await bob.ctx.get(`/api/documents/${docId}`);
    expect(metaRes.status()).toBe(404);
    expect(await metaRes.json()).toEqual({ error: 'not_found' });

    expect((await bob.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      404,
    );
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);

    // Stranger's owned and shared lists do not contain Alice's document.
    const bobOwned = (await (
      await bob.ctx.get('/api/documents?scope=owned')
    ).json()) as {
      documents: Array<{ id: string }>;
    };
    const bobShared = (await (
      await bob.ctx.get('/api/documents?scope=shared')
    ).json()) as {
      documents: Array<{ id: string }>;
    };
    expect(bobOwned.documents.some((d) => d.id === docId)).toBe(false);
    expect(bobShared.documents.some((d) => d.id === docId)).toBe(false);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });

  test('T-G1-03: malformed, traversal, SQL-like, and oversized ids return 404 (never 500)', async () => {
    const user = await newUser('g1-ids');
    const badIds = [
      randomUUID(),
      'not-a-uuid',
      '..%2Fx',
      encodeURIComponent('1 OR 1=1'),
      'a'.repeat(4096),
      'a'.repeat(10_240),
    ];

    for (const id of badIds) {
      const meta = await user.ctx.get(`/api/documents/${id}`);
      if (id.length >= 10_000 && process.env.BASE_URL) {
        // Vercel's edge router rejects >8 KB path segments before invoking Next.js.
        const vercelErr = meta.headers()['x-vercel-error'];
        expect(
          meta.status() === 404 ||
            meta.status() === 414 ||
            (meta.status() === 502 && vercelErr === 'ROUTER_CANNOT_MATCH'),
        ).toBe(true);
      } else {
        expect(meta.status()).toBe(404);
      }
      if (id.length < 1000) {
        const [viewRes, dlRes, delRes] = await Promise.all([
          user.ctx.get(`/api/documents/${id}/view`),
          user.ctx.get(`/api/documents/${id}/download`),
          user.ctx.delete(`/api/documents/${id}`),
        ]);
        expect(viewRes.status()).toBe(404);
        expect(dlRes.status()).toBe(404);
        expect(delRes.status()).toBe(404);
      }
    }

    await user.ctx.dispose();
  });

  test('T-G1-05: stranger GET /documents/<id> page returns 404 without leaking filename', async () => {
    const alice = await newUser('g1-page-a');
    const bob = await newUser('g1-page-b');

    const secretFilename = 'ultra-secret-q4-layoff-plan.txt';
    const docId = await uploadDoc(alice.ctx, {
      name: secretFilename,
      mimeType: 'text/plain',
      buffer: Buffer.from('Secret body', 'utf8'),
    });

    const pageRes = await bob.ctx.get(`/documents/${docId}`);
    expect(pageRes.status()).toBe(404);
    const html = await pageRes.text();
    expect(html).not.toContain(secretFilename);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });

  test('T-G1-06 & T-G4-03: stranger cannot delete; owner delete purges access immediately', async () => {
    const alice = await newUser('g1-del-a');
    const bob = await newUser('g1-del-b');

    const docId = await uploadDoc(alice.ctx, {
      name: 'contract.pdf',
      mimeType: 'application/pdf',
      buffer: SAMPLE_PDF,
    });

    // T-G4-03: stranger DELETE returns 404 and document stays intact for Alice.
    const strangerDel = await bob.ctx.delete(`/api/documents/${docId}`);
    expect(strangerDel.status()).toBe(404);
    expect(
      (await alice.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);

    // Owner DELETE returns 204; subsequent metadata, view, download, and list exclude it.
    const ownerDel = await alice.ctx.delete(`/api/documents/${docId}`);
    expect(ownerDel.status()).toBe(204);

    expect((await alice.ctx.get(`/api/documents/${docId}`)).status()).toBe(404);
    expect((await alice.ctx.get(`/api/documents/${docId}/view`)).status()).toBe(
      404,
    );
    expect(
      (await alice.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);

    const owned = (await (
      await alice.ctx.get('/api/documents?scope=owned')
    ).json()) as {
      documents: Array<{ id: string }>;
    };
    expect(owned.documents.some((d) => d.id === docId)).toBe(false);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
  });

  test('T-G1-09, T-G1-10 & T-HDR-02: no-store headers, HEAD 405, and Fetch-Metadata cross-site 403', async () => {
    const alice = await newUser('g1-hdr');
    const docId = await uploadDoc(alice.ctx, {
      name: 'policy.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Internal policy text', 'utf8'),
    });

    const listRes = await alice.ctx.get('/api/documents?scope=owned');
    expect(listRes.status()).toBe(200);
    expect(listRes.headers()['cache-control']).toContain('no-store');

    const metaRes = await alice.ctx.get(`/api/documents/${docId}`);
    expect(metaRes.status()).toBe(200);
    expect(metaRes.headers()['cache-control']).toContain('no-store');

    const viewRes = await alice.ctx.get(`/api/documents/${docId}/view`);
    expect(viewRes.status()).toBe(200);
    expect(viewRes.headers()['cache-control']).toContain('no-store');
    expect(viewRes.headers()['content-disposition']).toContain('inline');

    const dlRes = await alice.ctx.get(`/api/documents/${docId}/download`);
    expect(dlRes.status()).toBe(200);
    expect(dlRes.headers()['cache-control']).toContain('no-store');
    expect(dlRes.headers()['content-disposition']).toContain('attachment');

    // T-G1-10: HEAD on content routes returns 405.
    expect(
      (await alice.ctx.head(`/api/documents/${docId}/view`)).status(),
    ).toBe(405);
    expect(
      (await alice.ctx.head(`/api/documents/${docId}/download`)).status(),
    ).toBe(405);

    // T-HDR-02: cross-site no-cors pull to /download returns 403.
    const crossSite = await alice.ctx.get(`/api/documents/${docId}/download`, {
      headers: {
        'Sec-Fetch-Site': 'cross-site',
        'Sec-Fetch-Mode': 'no-cors',
      },
    });
    expect(crossSite.status()).toBe(403);

    await alice.ctx.dispose();
  });

  test('T-G1-04 & T-G1-08: stranger gets 404 on /shares, and C cannot use a share granted to B', async () => {
    const alice = await newUser('g1-s-a');
    const bob = await newUser('g1-s-b');
    const charlie = await newUser('g1-s-c');

    const docId = await uploadDoc(alice.ctx, {
      name: 'shared-to-b.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('only for bob', 'utf8'),
    });

    expect(await shareDoc(alice.ctx, docId, bob.email, 'download')).toBe(201);

    // T-G1-04: Charlie gets 404 on /shares list and POST /shares.
    expect(
      (await charlie.ctx.get(`/api/documents/${docId}/shares`)).status(),
    ).toBe(404);
    expect(await shareDoc(charlie.ctx, docId, charlie.email, 'view')).toBe(404);

    // T-G1-08: Charlie cannot access metadata, view, or download using Bob's shared document ID.
    expect((await charlie.ctx.get(`/api/documents/${docId}`)).status()).toBe(
      404,
    );
    expect(
      (await charlie.ctx.get(`/api/documents/${docId}/view`)).status(),
    ).toBe(404);
    expect(
      (await charlie.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);

    // T-G1-06 (grantee): Deleting document immediately returns 404 for former grantee Bob.
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(200);
    expect((await alice.ctx.delete(`/api/documents/${docId}`)).status()).toBe(
      204,
    );
    expect(
      (await bob.ctx.get(`/api/documents/${docId}/download`)).status(),
    ).toBe(404);
    expect((await bob.ctx.get(`/api/documents/${docId}`)).status()).toBe(404);

    await alice.ctx.dispose();
    await bob.ctx.dispose();
    await charlie.ctx.dispose();
  });
});
