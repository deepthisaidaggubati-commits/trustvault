import 'server-only';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import { env } from '@/lib/env';

// Node 24 defaults Happy Eyeballs to 250ms, which can time out against cross-region Neon endpoints.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

const globalForPool = globalThis as unknown as { __tvPool?: Pool };

// Reuse one pool across dev hot reloads; keep max connections small for serverless/Neon pooling.
const pool =
  globalForPool.__tvPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    // Short idle timeout + keepalive avoids picking up half-closed remote pooler sockets.
    idleTimeoutMillis: 4_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 5_000,
  });

// Handle idle backend disconnects (e.g. Neon pooler ECONNRESET) so pg-pool evicts
// dead sockets instead of emitting an unhandled EventEmitter error.
if (pool.listenerCount('error') === 0) {
  pool.on('error', (err) => {
    console.error('Postgres idle client error:', err.message);
  });
}

if (process.env.NODE_ENV !== 'production') {
  globalForPool.__tvPool = pool;
}

export const db = drizzle(pool, { schema });
export { pool };
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Executor = Db | Tx;
