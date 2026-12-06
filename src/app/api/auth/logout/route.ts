import { clearSessionCookie, getSessionCookie } from '@/server/auth/cookies';
import { requireUser } from '@/server/auth/current-user';
import { toResponse } from '@/server/http/errors';
import { noContent } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import { logoutUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    assertSameOriginForMutation(req);
    const actor = await requireUser();
    const token = await getSessionCookie();
    await logoutUser(actor, token, requestMeta(req));
    await clearSessionCookie();
    return noContent(204);
  } catch (err) {
    return toResponse(err);
  }
}
