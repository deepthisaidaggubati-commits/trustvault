import type { NextConfig } from 'next';

const securityHeaders = [
  // Prevent MIME-type sniffing across all responses.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Do not leak sensitive document URLs or IDs in Referer headers.
  { key: 'Referrer-Policy', value: 'no-referrer' },
  // Mitigate clickjacking by disallowing cross-origin framing.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  // Disable powerful browser features not used by TrustVault.
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  // Enforce HTTPS for 2 years on production domains.
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains',
  },
  // Isolate browsing context from cross-origin windows.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  // Explicitly do not enable cacheComponents or partialPrefetching so dynamic = 'force-dynamic'
  // and runtime = 'nodejs' work cleanly and no user-specific views or routes are cached/preserved.
  poweredByHeader: false,
  // Keep native Argon2id addon external so Turbopack/Vercel loads the platform binary cleanly.
  serverExternalPackages: ['@node-rs/argon2'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
