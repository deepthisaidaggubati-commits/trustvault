import { redirect } from 'next/navigation';
import { SharedTable } from '@/components/shared-table';
import { listSharedWithMe } from '@/server/services/documents';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function SharedDocumentsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const docs = await listSharedWithMe(user);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Shared with me
        </h1>
        <p className="text-muted-foreground text-sm">
          Access is verified on the server for every view and download.
        </p>
      </div>

      <SharedTable documents={docs} />
    </div>
  );
}
