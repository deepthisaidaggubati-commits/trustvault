import { toResponse } from '@/server/http/errors';
import { json, noContent } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import {
  deleteDocument,
  getDocumentForActor,
} from '@/server/services/documents';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    const res = await getDocumentForActor(actor, id, requestMeta(req));
    if (res.kind === 'not_found') return json({ error: 'not_found' }, 404);
    if (res.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return json({ ...res.doc, myAccess: res.myAccess }, 200);
  } catch (err) {
    return toResponse(err);
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOriginForMutation(req);
    const actor = await requireUser();
    const { id } = await params;
    const res = await deleteDocument(actor, id, requestMeta(req));
    if (res.kind === 'not_found') return json({ error: 'not_found' }, 404);
    if (res.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return noContent(204);
  } catch (err) {
    return toResponse(err);
  }
}
