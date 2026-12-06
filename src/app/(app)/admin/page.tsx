import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminVerifyCard } from '@/components/admin-verify-card';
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
      <div className="space-y-4 py-12">
        <p className="text-destructive font-mono text-xs font-medium uppercase">
          403
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Access denied</h1>
        <p className="text-muted-foreground text-sm">
          Administrator privileges are required to access audit chain
          verification.
        </p>
        <Button asChild variant="outline">
          <Link href="/documents">Back to documents</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Admin Security Console
        </h1>
        <p className="text-muted-foreground text-sm">
          Inspect cryptographic integrity of the append-only audit log. Admins
          cannot view or download document contents unless explicitly shared.
        </p>
      </div>

      <AdminVerifyCard
        initialResult={{
          valid: verification.valid,
          checked: verification.checked,
          firstInvalidSeq: verification.firstInvalidSeq,
          headHash: verification.headHash,
        }}
      />

      <p className="text-muted-foreground text-xs">
        Append-only. Entries cannot be edited or deleted.
      </p>
    </div>
  );
}
