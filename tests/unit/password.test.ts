import { describe, expect, it } from 'vitest';
import {
  DUMMY_HASH,
  hashPassword,
  verifyPassword,
} from '@/server/auth/password';

describe('Argon2id password hashing (P3.1)', () => {
  it('produces an $argon2id$ PHC hash and verifies matching passwords', async () => {
    const password = 'correct-horse-battery-staple';
    const hashed = await hashPassword(password);

    expect(hashed.startsWith('$argon2id$')).toBe(true);
    expect(hashed).not.toContain(password);
    await expect(verifyPassword(hashed, password)).resolves.toBe(true);
    await expect(verifyPassword(hashed, 'wrong-password-1234')).resolves.toBe(
      false,
    );
  });

  it('provides a valid $argon2id$ DUMMY_HASH for timing equalization', async () => {
    expect(DUMMY_HASH.startsWith('$argon2id$')).toBe(true);
    await expect(
      verifyPassword(DUMMY_HASH, 'any-attempted-password'),
    ).resolves.toBe(false);
  });
});
