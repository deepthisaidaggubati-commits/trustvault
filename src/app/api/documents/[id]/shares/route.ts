import { shareInputSchema } from '@/lib/validation';
import { toResponse } from '@/server/http/errors';
import { json, readJsonBody } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import { listShares, shareDocument } from '@/server/services/shares';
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
    const res = await listShares(actor, id, requestMeta(req));
    if (res.kind === 'not_found') return json({ error: 'not_found' }, 404);
    if (res.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return json({ shares: res.shares }, 200);
  } catch (err) {
    return toResponse(err);
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOriginForMutation(req);
    const actor = await requireUser();
    const { id } = await params;
    const body = shareInputSchema.parse(await readJsonBody(req));
    const res = await shareDocument(actor, id, body, requestMeta(req));

    switch (res.kind) {
      case 'not_found':
        return json({ error: 'not_found' }, 404);
      case 'forbidden':
        return json({ error: 'forbidden' }, 403);
      case 'user_not_found':
        return json({ error: 'user_not_found' }, 404);
      case 'invalid_grantee':
        return json({ error: 'invalid_grantee' }, 400);
      case 'created':
        return json({ share: res.share }, 201);
      case 'updated':
      case 'unchanged':
        return json({ share: res.share }, 200);
    }
  } catch (err) {
    return toResponse(err);
  }
}
