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
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPool.__tvPool = pool;
}

export const db = drizzle(pool, { schema });
export { pool };
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Executor = Db | Tx;
