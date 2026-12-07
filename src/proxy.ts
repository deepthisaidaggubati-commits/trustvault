import { NextResponse, type NextRequest } from 'next/server';

export function buildCspHeader(
  nonce: string,
  options: { isDev: boolean; isHttps: boolean },
) {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${options.isDev ? " 'unsafe-eval'" : ''}`,
    // Inline style attributes used by progress bars and toast transitions require 'unsafe-inline' here.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    ...(options.isHttps ? ['upgrade-insecure-requests'] : []),
  ];
  return directives.join('; ');
}

export function proxy(request: NextRequest) {
  // Intentionally no authentication or authorization logic here (CVE-2025-29927 defense):
  // this proxy exists solely to issue a per-request CSP nonce header for Next.js SSR.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const nonce = Buffer.from(bytes).toString('base64');

  const isDev = process.env.NODE_ENV === 'development';
  const forwardedProto = request.headers.get('x-forwarded-proto');
  const isHttps =
    request.nextUrl.protocol === 'https:' || forwardedProto === 'https';

  const csp = buildCspHeader(nonce, { isDev, isHttps });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set('Content-Security-Policy', csp);

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all page routes except API endpoints (which set their own strict CSP
     * on content responses) and static Next.js asset bundles.
     */
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
