import { z } from 'zod';
import { HttpError, toResponse } from '@/server/http/errors';
import { json } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import {
  assertUploadContentLength,
  MAX_UPLOAD_BYTES,
} from '@/server/security/upload-validation';
import {
  listOwned,
  listSharedWithMe,
  uploadDocument,
} from '@/server/services/documents';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const listScopeSchema = z.enum(['owned', 'shared']).default('owned');

export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    const url = new URL(req.url);
    const scope = listScopeSchema.parse(
      url.searchParams.get('scope') ?? undefined,
    );
    const docs =
      scope === 'shared'
        ? await listSharedWithMe(actor)
        : await listOwned(actor);
    return json({ documents: docs }, 200);
  } catch (err) {
    return toResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOriginForMutation(req);
    assertUploadContentLength(req);
    const actor = await requireUser();

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new HttpError(400, 'invalid_multipart');
    }

    const entry = form.get('file');
    if (!(entry instanceof File)) {
      throw new HttpError(400, 'missing_file');
    }

    if (entry.size > MAX_UPLOAD_BYTES) {
      throw new HttpError(413, 'payload_too_large');
    }

    const bytes = Buffer.from(await entry.arrayBuffer());
    const doc = await uploadDocument(
      actor,
      entry.name,
      bytes,
      requestMeta(req),
    );
    return json({ id: doc.id }, 201);
  } catch (err) {
    return toResponse(err);
  }
}
