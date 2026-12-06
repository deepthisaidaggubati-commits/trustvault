import { afterEach, describe, expect, it, vi } from 'vitest';

const KEY_A = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
const KEY_B = 'AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=';

describe('AES-256-GCM file encryption (P4.1 / T-UP-05)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('T-UP-05: round-trips plaintext, rejects wrong documentId, and rejects tampered bytes', async () => {
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://trustvault_app:secret@localhost:5432/trustvault',
    );
    vi.stubEnv('FILE_ENCRYPTION_KEY', KEY_A);
    vi.stubEnv('APP_ORIGINS', 'http://localhost:3100');
    vi.resetModules();

    const { decryptFile, encryptFile } =
      await import('@/server/security/file-crypto');

    const docId = '550e8400-e29b-41d4-a716-446655440000';
    const otherDocId = '550e8400-e29b-41d4-a716-446655440001';
    const plaintext = Buffer.from(
      'Confidential TrustVault payload 12345',
      'utf8',
    );

    const encrypted = encryptFile(plaintext, docId);
    expect(encrypted.iv.length).toBe(12);
    expect(encrypted.authTag.length).toBe(16);
    expect(encrypted.ciphertext.equals(plaintext)).toBe(false);

    // Same plaintext encrypts with distinct random IVs.
    const encrypted2 = encryptFile(plaintext, docId);
    expect(encrypted2.iv.equals(encrypted.iv)).toBe(false);

    // Valid decrypt succeeds.
    expect(decryptFile(encrypted, docId).equals(plaintext)).toBe(true);

    // Wrong documentId fails AAD verification.
    expect(() => decryptFile(encrypted, otherDocId)).toThrow();

    // Tampered ciphertext byte fails GCM auth tag verification.
    const tamperedCt = Buffer.from(encrypted.ciphertext);
    tamperedCt[0] = (tamperedCt[0] ?? 0) ^ 0xff;
    expect(() =>
      decryptFile({ ...encrypted, ciphertext: tamperedCt }, docId),
    ).toThrow();

    // Tampered authTag byte fails.
    const tamperedTag = Buffer.from(encrypted.authTag);
    tamperedTag[0] = (tamperedTag[0] ?? 0) ^ 0xff;
    expect(() =>
      decryptFile({ ...encrypted, authTag: tamperedTag }, docId),
    ).toThrow();

    // Wrong encryption key fails.
    vi.stubEnv('FILE_ENCRYPTION_KEY', KEY_B);
    vi.resetModules();
    const { decryptFile: decryptWithWrongKey } =
      await import('@/server/security/file-crypto');
    expect(() => decryptWithWrongKey(encrypted, docId)).toThrow();
  });
});
