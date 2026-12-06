import { toResponse } from '@/server/http/errors';
import { json, noContent } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import { revokeShare } from '@/server/services/shares';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; granteeId: string }> },
) {
  try {
    assertSameOriginForMutation(req);
    const actor = await requireUser();
    const { id, granteeId } = await params;
    const res = await revokeShare(actor, id, granteeId, requestMeta(req));

    if (res.kind === 'not_found' || res.kind === 'share_not_found') {
      return json({ error: 'not_found' }, 404);
    }
    if (res.kind === 'forbidden') {
      return json({ error: 'forbidden' }, 403);
    }
    return noContent(204);
  } catch (err) {
    return toResponse(err);
  }
}
