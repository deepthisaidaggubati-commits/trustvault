import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '@/server/db/client';

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    // Do not leak DB error internals to callers; health route returns generic 503.
    return false;
  }
}
