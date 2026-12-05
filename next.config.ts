import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Explicitly do not enable cacheComponents or partialPrefetching so dynamic = 'force-dynamic'
  // and runtime = 'nodejs' work cleanly and no user-specific views or routes are cached/preserved.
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
