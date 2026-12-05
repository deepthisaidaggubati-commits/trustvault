import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/server/services/health';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const dbUp = await checkDatabaseHealth();
  return NextResponse.json(
    { ok: dbUp, db: dbUp ? 'up' : 'down' },
    {
      status: dbUp ? 200 : 503,
      headers: {
        'Cache-Control': 'private, no-store, max-age=0',
      },
    },
  );
}
