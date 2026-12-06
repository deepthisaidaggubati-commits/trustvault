import { auditQuerySchema } from '@/lib/validation';
import { toResponse } from '@/server/http/errors';
import { json } from '@/server/http/respond';
import { requestMeta } from '@/server/security/request-meta';
import { listForDocument } from '@/server/services/audit';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Export GET only so POST/PUT/PATCH/DELETE return 405 Method Not Allowed.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireUser();
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const query = auditQuerySchema.parse({
      cursor: searchParams.get('cursor') ?? undefined,
      action: searchParams.get('action') ?? undefined,
    });

    const res = await listForDocument(actor, id, query, requestMeta(req));
    if (res.kind === 'not_found') return json({ error: 'not_found' }, 404);
    if (res.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return json({ entries: res.entries, nextCursor: res.nextCursor }, 200);
  } catch (err) {
    return toResponse(err);
  }
}
