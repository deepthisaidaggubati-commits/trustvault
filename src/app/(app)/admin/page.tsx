import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ShieldX } from 'lucide-react';
import { AdminVerifyCard } from '@/components/admin-verify-card';
import { PageHeader } from '@/components/ds/page-header';
import { Button } from '@/components/ui/button';
import { requestMetaFromHeaders } from '@/server/security/request-meta';
import { verifyChain } from '@/server/services/audit';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const meta = requestMetaFromHeaders(await headers());
  // Enforce admin role on the server before querying or rendering any chain data.
  const verification = await verifyChain(user, meta);

  if (verification.kind === 'forbidden') {
    return (
      <div className="surface-card animate-enter border-line bg-surface flex flex-col items-start gap-4 rounded-xl border p-6 sm:p-8">
        <span className="border-danger/30 bg-danger/10 text-danger flex size-11 items-center justify-center rounded-full border shadow-[0_0_24px_-8px_var(--danger)]">
          <ShieldX className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <p className="text-ink-muted font-mono text-xs">403</p>
          <h1 className="text-ink text-xl font-semibold tracking-[-0.02em]">
            Access denied
          </h1>
          <p className="text-ink-muted text-sm">
            Administrator privileges are required to access audit chain
            verification.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/documents" prefetch={false}>
            Back to documents
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Admin"
        description="Check that the append-only audit log has not been altered. Admins cannot view or download document contents unless a document is shared with them."
      />

      <AdminVerifyCard
        initialResult={{
          valid: verification.valid,
          checked: verification.checked,
          firstInvalidSeq: verification.firstInvalidSeq,
          headHash: verification.headHash,
        }}
      />

      <p className="text-ink-muted mt-6 text-xs">
        Append-only. Entries cannot be edited or deleted.
      </p>
    </>
  );
}
