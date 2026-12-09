import { redirect } from 'next/navigation';
import { SharedTable } from '@/components/shared-table';
import { PageHeader } from '@/components/ds/page-header';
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
    <>
      <PageHeader
        title="Shared with me"
        description="Documents other people have shared with you. Your access is checked on the server every time you open one."
      />
      {/* Only the fields the list shows are sent to the browser. */}
      <SharedTable
        documents={docs.map((d) => ({
          id: d.id,
          filename: d.filename,
          mimeType: d.mimeType,
          sizeBytes: d.sizeBytes,
          ownerEmail: d.ownerEmail,
          permission: d.permission,
          grantedAt: d.grantedAt,
        }))}
      />
    </>
  );
}
