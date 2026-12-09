import 'server-only';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import { withExplicitVerifyFull } from './connection-string';
import { env } from '@/lib/env';

// Node 24 defaults Happy Eyeballs to 250ms, which can time out against cross-region Neon endpoints.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

const globalForPool = globalThis as unknown as { __tvPool?: Pool };

let realPool: Pool | null = null;
let realDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

function getOrCreatePool(): Pool {
  if (realPool) return realPool;
  // Reuse one pool across dev hot reloads; keep max connections small for serverless/Neon pooling.
  const created =
    globalForPool.__tvPool ??
    new Pool({
      // Same TLS verification pg already applies, without the per-connection warning.
      connectionString: withExplicitVerifyFull(env.DATABASE_URL),
      max: 5,
      // Short idle timeout + keepalive avoids picking up half-closed remote pooler sockets.
      idleTimeoutMillis: 4_000,
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 5_000,
    });

  // Handle idle backend disconnects (e.g. Neon pooler ECONNRESET) so pg-pool evicts
  // dead sockets instead of emitting an unhandled EventEmitter error.
  if (created.listenerCount('error') === 0) {
    created.on('error', (err) => {
      console.error('Postgres idle client error:', err.message);
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    globalForPool.__tvPool = created;
  }
  realPool = created;
  return realPool;
}

function getOrCreateDb() {
  if (!realDb) {
    realDb = drizzle(getOrCreatePool(), { schema });
  }
  return realDb;
}

const deferPoolInit =
  process.env.NEXT_PHASE === 'phase-production-build' &&
  !process.env.DATABASE_URL;

const pool: Pool = deferPoolInit
  ? new Proxy({} as Pool, {
      get(_target, prop) {
        const instance = getOrCreatePool();
        const value = Reflect.get(instance, prop);
        return typeof value === 'function' ? value.bind(instance) : value;
      },
    })
  : getOrCreatePool();

export const db: ReturnType<typeof drizzle<typeof schema>> = deferPoolInit
  ? new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
      get(_target, prop) {
        const instance = getOrCreateDb();
        const value = Reflect.get(instance, prop);
        return typeof value === 'function' ? value.bind(instance) : value;
      },
    })
  : getOrCreateDb();

export { pool };
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type Executor = Db | Tx;
