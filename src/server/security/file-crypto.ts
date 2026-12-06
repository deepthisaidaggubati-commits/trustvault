import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '@/lib/env';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

function getEncryptionKey(): Buffer {
  const key = Buffer.from(env.FILE_ENCRYPTION_KEY, 'base64');
  if (key.length !== 32) {
    throw new Error('FILE_ENCRYPTION_KEY must decode to 32 bytes');
  }
  return key;
}

export type EncryptedBlob = {
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
};

export function encryptFile(
  plaintext: Uint8Array,
  documentId: string,
): EncryptedBlob {
  const key = getEncryptionKey();
  // Unique 96-bit random IV per encryption operation (required for GCM confidentiality/authenticity).
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  // Bind ciphertext + authTag to documentId so blobs cannot be swapped across documents.
  cipher.setAAD(Buffer.from(documentId, 'utf8'));

  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return { ciphertext, iv, authTag };
}

export function decryptFile(
  blob: { ciphertext: Buffer; iv: Buffer; authTag: Buffer },
  documentId: string,
): Buffer {
  if (blob.iv.length !== IV_BYTES || blob.authTag.length !== AUTH_TAG_BYTES) {
    throw new Error('Malformed encrypted blob parameters');
  }

  const key = getEncryptionKey();
  const decipher = createDecipheriv(ALGORITHM, key, blob.iv, {
    authTagLength: AUTH_TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(documentId, 'utf8'));
  decipher.setAuthTag(blob.authTag);

  return Buffer.concat([decipher.update(blob.ciphertext), decipher.final()]);
}
