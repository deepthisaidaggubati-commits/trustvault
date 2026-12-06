import { describe, expect, it } from 'vitest';
import {
  MAX_UPLOAD_BYTES,
  assertUploadContentLength,
  sanitizeFilename,
  validateUploadedFile,
} from '@/server/security/upload-validation';

describe('upload validation (P4.2)', () => {
  it('accepts valid PDF, PNG, and UTF-8 .txt/.md/.csv files by content', async () => {
    const pdfBytes = Buffer.from(
      '%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n',
      'utf8',
    );
    const pdf = await validateUploadedFile('report.pdf', pdfBytes);
    expect(pdf.mimeType).toBe('application/pdf');
    expect(pdf.filename).toBe('report.pdf');
    expect(pdf.sha256).toMatch(/^[0-9a-f]{64}$/);

    // Minimal valid 8-byte PNG signature + IHDR header so file-type recognizes image/png.
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
    ]);
    const png = await validateUploadedFile('diagram.png', pngBytes);
    expect(png.mimeType).toBe('image/png');

    const txt = await validateUploadedFile(
      'notes.txt',
      Buffer.from('<script>alert(1)</script>', 'utf8'),
    );
    expect(txt.mimeType).toBe('text/plain');
  });

  it('rejects HTML, SVG, EXE-renamed-.pdf, and invalid UTF-8 .txt with 415', async () => {
    await expect(
      validateUploadedFile(
        'evil.html',
        Buffer.from('<html><body><script>1</script></body></html>'),
      ),
    ).rejects.toMatchObject({ status: 415 });

    await expect(
      validateUploadedFile(
        'evil.svg',
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        ),
      ),
    ).rejects.toMatchObject({ status: 415 });

    // PE/MZ executable header disguised with .pdf extension.
    const mzExe = Buffer.alloc(128, 0);
    mzExe[0] = 0x4d; // 'M'
    mzExe[1] = 0x5a; // 'Z'
    mzExe.writeUInt32LE(64, 0x3c);
    mzExe.write('PE\0\0', 64, 'ascii');
    await expect(
      validateUploadedFile('invoice.pdf', mzExe),
    ).rejects.toMatchObject({ status: 415 });

    // Invalid UTF-8 bytes disguised as .txt.
    await expect(
      validateUploadedFile('bad.txt', Buffer.from([0xff, 0xfe, 0x80])),
    ).rejects.toMatchObject({ status: 415 });
  });

  it('rejects > 4 MB payloads with 413', async () => {
    const oversized = Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0x41);
    await expect(
      validateUploadedFile('big.txt', oversized),
    ).rejects.toMatchObject({ status: 413 });

    const req = new Request('http://localhost:3100/api/documents', {
      method: 'POST',
      headers: { 'content-length': String(5 * 1024 * 1024) },
    });
    expect(() => assertUploadContentLength(req)).toThrow(/payload_too_large/);
  });

  it('sanitizes traversal, Windows paths, and control characters from filenames', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFilename('C:\\Users\\evil\\..\\secret:file?.pdf')).toBe(
      'secretfile.pdf',
    );
    expect(sanitizeFilename('   ...\n\t  ')).toBe('document');
    expect(sanitizeFilename(`${'a'.repeat(300)}.pdf`).length).toBe(255);
  });
});
