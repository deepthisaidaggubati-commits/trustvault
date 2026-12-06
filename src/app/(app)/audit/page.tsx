import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { AuditTable } from '@/components/audit-table';
import { Button } from '@/components/ui/button';
import { listForActor } from '@/server/services/audit';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const page = await listForActor(user, {});
  const serializedEntries = page.entries.map((entry) => ({
    ...entry,
    occurredAt: entry.occurredAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Audit Trail</h1>
          <p className="text-muted-foreground text-sm">
            {user.role === 'admin'
              ? 'System-wide security and document events across TrustVault.'
              : 'Events for documents you own and your account authentication activity.'}
          </p>
        </div>
        {user.role === 'admin' && (
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link href="/admin">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Verify chain
            </Link>
          </Button>
        )}
      </div>

      <AuditTable
        endpoint="/api/audit"
        initialEntries={serializedEntries}
        initialNextCursor={page.nextCursor}
      />
    </div>
  );
}
