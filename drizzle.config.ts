import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { defineConfig } from 'drizzle-kit';

// Increase Happy Eyeballs per-family timeout for cross-region Neon TLS/TCP handshakes on Node 24.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

export default defineConfig({
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL_OWNER!,
  },
  strict: true,
  verbose: true,
});
