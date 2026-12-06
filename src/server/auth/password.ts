import 'server-only';
import { hash, hashSync, verify, type Options } from '@node-rs/argon2';

// OWASP minimum recommended Argon2id parameters for interactive logins.
// Algorithm value 2 = Algorithm.Argon2id (const enum value used directly for isolatedModules).
const ARGON2_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
};

// Computed once at module load to equalize response timing when an email does not exist.
export const DUMMY_HASH = hashSync(
  'trustvault-dummy-password-for-timing-equalization',
  ARGON2_OPTIONS,
);

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  return verify(storedHash, password, ARGON2_OPTIONS);
}
