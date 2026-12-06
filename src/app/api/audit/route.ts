import { auditQuerySchema } from '@/lib/validation';
import { toResponse } from '@/server/http/errors';
import { json } from '@/server/http/respond';
import { listForActor } from '@/server/services/audit';
import { requireUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Export GET only so PUT/PATCH/DELETE/POST on /api/audit return 405 Method Not Allowed.
export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    const { searchParams } = new URL(req.url);
    const query = auditQuerySchema.parse({
      cursor: searchParams.get('cursor') ?? undefined,
      action: searchParams.get('action') ?? undefined,
    });

    const page = await listForActor(actor, query);
    return json({ entries: page.entries, nextCursor: page.nextCursor }, 200);
  } catch (err) {
    return toResponse(err);
  }
}
