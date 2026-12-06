import 'server-only';
import { HttpError } from '@/server/http/errors';

export function assertFetchMetadataAllowed(req: Request): void {
  const fetchSite = req.headers.get('sec-fetch-site');
  // Block cross-site subresource pulls (e.g. <img src=".../download"> or no-cors cross-site fetch).
  if (fetchSite === 'cross-site') {
    throw new HttpError(403, 'cross_site_blocked');
  }
}
