import 'server-only';
import { createHash } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';
import { HttpError } from '@/server/http/errors';

// Stay under Vercel's ~4.5 MB serverless body limit while bounding memory/DB usage.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const ALLOWED_BINARY_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv']);

export type ValidatedUpload = {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  bytes: Buffer;
};

export function assertUploadContentLength(req: Request): void {
  const raw = req.headers.get('content-length');
  if (!raw) return;
  const len = Number(raw);
  if (
    Number.isFinite(len) &&
    len > MAX_UPLOAD_BYTES + MAX_MULTIPART_OVERHEAD_BYTES
  ) {
    throw new HttpError(413, 'payload_too_large');
  }
}

export function sanitizeFilename(raw: string): string {
  // Take only the trailing basename after both POSIX and Windows separators.
  const normalized = raw.replace(/\\/g, '/');
  const segments = normalized.split('/').filter(Boolean);
  const base = segments.at(-1) ?? '';

  const cleaned = base
    // Strip ASCII control characters and filesystem-unsafe punctuation.
    .replace(/[\x00-\x1f\x7f\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');

  if (!cleaned) return 'document';
  return cleaned.slice(0, 255);
}

function getLowerExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  if (dot <= 0) return '';
  return filename.slice(dot).toLowerCase();
}

function isValidUtf8Text(bytes: Buffer): boolean {
  // Reject NUL bytes so binary payloads renamed to .txt are never accepted as text.
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export async function validateUploadedFile(
  rawFilename: string,
  bytes: Buffer,
): Promise<ValidatedUpload> {
  if (bytes.byteLength === 0) {
    throw new HttpError(400, 'empty_file');
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new HttpError(413, 'payload_too_large');
  }

  const filename = sanitizeFilename(rawFilename);
  // Ignore browser-supplied file.type completely; inspect actual magic bytes instead.
  const detected = await fileTypeFromBuffer(bytes);

  let mimeType: string | null = null;
  if (detected) {
    if (ALLOWED_BINARY_MIMES.has(detected.mime)) {
      mimeType = detected.mime;
    }
  } else {
    const ext = getLowerExtension(filename);
    if (ALLOWED_TEXT_EXTENSIONS.has(ext) && isValidUtf8Text(bytes)) {
      mimeType = 'text/plain';
    }
  }

  if (!mimeType) {
    throw new HttpError(415, 'unsupported_media_type');
  }

  const sha256 = createHash('sha256').update(bytes).digest('hex');

  return {
    filename,
    mimeType,
    sizeBytes: bytes.byteLength,
    sha256,
    bytes,
  };
}
