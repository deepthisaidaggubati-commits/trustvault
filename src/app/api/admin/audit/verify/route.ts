import { toResponse } from '@/server/http/errors';
import { json } from '@/server/http/respond';
import { requestMeta } from '@/server/security/request-meta';
import { verifyChain } from '@/server/services/audit';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Export GET only so mutations on the admin verification endpoint return 405.
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    const res = await verifyChain(actor, requestMeta(req));
    if (res.kind === 'forbidden') return json({ error: 'forbidden' }, 403);
    return json(
      {
        valid: res.valid,
        checked: res.checked,
        firstInvalidSeq: res.firstInvalidSeq,
        headHash: res.headHash,
      },
      200,
    );
  } catch (err) {
    return toResponse(err);
  }
}
