import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { AuditTable } from '@/components/audit-table';
import { PageHeader } from '@/components/ds/page-header';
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
    <>
      <PageHeader
        title="Audit"
        description={
          user.role === 'admin'
            ? 'Every security and document event across TrustVault.'
            : 'Events for documents you own, and activity on your account.'
        }
        actions={
          user.role === 'admin' && (
            <Button asChild variant="outline">
              <Link href="/admin" prefetch={false}>
                <ShieldCheck aria-hidden="true" />
                Verify chain
              </Link>
            </Button>
          )
        }
      />

      <AuditTable
        endpoint="/api/audit"
        initialEntries={serializedEntries}
        initialNextCursor={page.nextCursor}
      />
    </>
  );
}
