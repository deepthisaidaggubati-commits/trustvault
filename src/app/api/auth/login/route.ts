import { loginSchema } from '@/lib/validation';
import { setSessionCookie } from '@/server/auth/cookies';
import { toResponse } from '@/server/http/errors';
import { json, readJsonBody } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import { loginUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    assertSameOriginForMutation(req);
    const body = loginSchema.parse(await readJsonBody(req));
    const { user, session } = await loginUser(
      body.email,
      body.password,
      requestMeta(req),
    );
    await setSessionCookie(session.token, session.expiresAt);
    return json(user, 200);
  } catch (err) {
    return toResponse(err);
  }
}
