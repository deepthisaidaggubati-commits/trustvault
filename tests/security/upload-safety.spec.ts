import { expect, test } from '@playwright/test';
import { newUser, uploadDoc } from './helpers';

test.describe('Upload Safety & Content Serving Hardening (P4.7 / T-UP-01..04)', () => {
  test('T-UP-01: upload > 4 MB returns 413', async () => {
    const user = await newUser('up01');
    const big = Buffer.alloc(4 * 1024 * 1024 + 1024, 0x41);

    const res = await user.ctx.post('/api/documents', {
      multipart: {
        file: { name: 'huge.txt', mimeType: 'text/plain', buffer: big },
      },
    });
    expect(res.status()).toBe(413);

    await user.ctx.dispose();
  });

  test('T-UP-02: HTML, SVG, and EXE disguised as .pdf return 415 even with spoofed file.type', async () => {
    const user = await newUser('up02');

    const htmlRes = await user.ctx.post('/api/documents', {
      multipart: {
        file: {
          name: 'xss.html',
          mimeType: 'application/pdf', // spoofed client MIME
          buffer: Buffer.from('<html><script>alert(1)</script></html>', 'utf8'),
        },
      },
    });
    expect(htmlRes.status()).toBe(415);

    const svgRes = await user.ctx.post('/api/documents', {
      multipart: {
        file: {
          name: 'vector.svg',
          mimeType: 'image/png', // spoofed client MIME
          buffer: Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>',
          ),
        },
      },
    });
    expect(svgRes.status()).toBe(415);

    const exe = Buffer.alloc(128, 0);
    exe[0] = 0x4d;
    exe[1] = 0x5a;
    exe.writeUInt32LE(64, 0x3c);
    exe.write('PE\0\0', 64, 'ascii');
    const exeRes = await user.ctx.post('/api/documents', {
      multipart: {
        file: {
          name: 'fake.pdf',
          mimeType: 'application/pdf',
          buffer: exe,
        },
      },
    });
    expect(exeRes.status()).toBe(415);

    await user.ctx.dispose();
  });

  test('T-UP-03: traversal/malicious filename is sanitized in metadata and Content-Disposition', async () => {
    const user = await newUser('up03');
    const docId = await uploadDoc(user.ctx, {
      name: '../../evil:name?.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello world', 'utf8'),
    });

    const metaRes = await user.ctx.get(`/api/documents/${docId}`);
    expect(metaRes.status()).toBe(200);
    const meta = (await metaRes.json()) as { filename: string };
    expect(meta.filename).toBe('evilname.txt');
    expect(meta.filename).not.toContain('..');
    expect(meta.filename).not.toContain('/');

    const dlRes = await user.ctx.get(`/api/documents/${docId}/download`);
    expect(dlRes.status()).toBe(200);
    const disp = dlRes.headers()['content-disposition'] ?? '';
    expect(disp).toContain('attachment;');
    expect(disp).toContain('evilname.txt');
    expect(disp).not.toContain('..');

    await user.ctx.dispose();
  });

  test('T-UP-04: text view serves text/plain, nosniff, CORP same-origin, and CSP sandbox', async () => {
    const user = await newUser('up04');
    const payload = '<script>alert("xss")</script>';
    const docId = await uploadDoc(user.ctx, {
      name: 'note.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(payload, 'utf8'),
    });

    const viewRes = await user.ctx.get(`/api/documents/${docId}/view`);
    expect(viewRes.status()).toBe(200);
    expect(viewRes.headers()['content-type']).toBe('text/plain; charset=utf-8');
    expect(viewRes.headers()['x-content-type-options']).toBe('nosniff');
    expect(viewRes.headers()['cross-origin-resource-policy']).toBe(
      'same-origin',
    );
    expect(viewRes.headers()['content-security-policy']).toContain('sandbox');
    expect(await viewRes.text()).toBe(payload);

    await user.ctx.dispose();
  });
});
