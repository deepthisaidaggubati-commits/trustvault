import { requireUser } from '@/server/services/users';
import { toResponse } from '@/server/http/errors';
import { json } from '@/server/http/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await requireUser();
    return json(user, 200);
  } catch (err) {
    return toResponse(err);
  }
}
