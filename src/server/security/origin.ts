import 'server-only';
import { env } from '@/lib/env';
import { HttpError } from '@/server/http/errors';

export function assertSameOriginForMutation(req: Request): void {
  // Reject cross-site browser requests signaled by Fetch Metadata.
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    throw new HttpError(403, 'forbidden_origin');
  }

  // Browsers always include Origin on cross-site state-changing requests;
  // non-browser API clients without Origin still pass through to session/authz checks.
  const origin = req.headers.get('origin');
  if (origin !== null && !env.APP_ORIGINS.includes(origin)) {
    throw new HttpError(403, 'forbidden_origin');
  }
}
