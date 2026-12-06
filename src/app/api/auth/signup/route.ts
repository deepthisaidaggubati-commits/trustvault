import { signupSchema } from '@/lib/validation';
import { setSessionCookie } from '@/server/auth/cookies';
import { toResponse } from '@/server/http/errors';
import { json, readJsonBody } from '@/server/http/respond';
import { assertSameOriginForMutation } from '@/server/security/origin';
import { requestMeta } from '@/server/security/request-meta';
import { signupUser } from '@/server/services/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    assertSameOriginForMutation(req);
    const body = signupSchema.parse(await readJsonBody(req));
    const { user, session } = await signupUser(
      body.email,
      body.password,
      requestMeta(req),
    );
    await setSessionCookie(session.token, session.expiresAt);
    return json(user, 201);
  } catch (err) {
    return toResponse(err);
  }
}
