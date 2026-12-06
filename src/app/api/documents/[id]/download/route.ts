import { contentResponse } from '@/server/http/content-response';
import { toResponse } from '@/server/http/errors';
import { json } from '@/server/http/respond';
import { assertFetchMetadataAllowed } from '@/server/security/fetch-metadata';
import { requestMeta } from '@/server/security/request-meta';
import { readDocumentContent } from '@/server/services/documents';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertFetchMetadataAllowed(req);
    const actor = await requireUser();
    const { id } = await params;
    const res = await readDocumentContent(
      actor,
      id,
      'download',
      requestMeta(req),
    );
    if (res.kind === 'not_found') return json({ error: 'not_found' }, 404);
    if (res.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return contentResponse(res.bytes, res.doc, 'attachment');
  } catch (err) {
    return toResponse(err);
  }
}

export function HEAD() {
  return new Response(null, {
    status: 405,
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}
