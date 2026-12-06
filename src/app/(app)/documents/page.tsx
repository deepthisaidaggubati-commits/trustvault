import { redirect } from 'next/navigation';
import { DocumentTable } from '@/components/document-table';
import { UploadDialog } from '@/components/upload-dialog';
import { listOwned } from '@/server/services/documents';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function DocumentsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const docs = await listOwned(user);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            My Documents
          </h1>
          <p className="text-muted-foreground text-sm">
            Only you can see this until you share it.
          </p>
        </div>
        <UploadDialog />
      </div>

      <DocumentTable documents={docs} />
    </div>
  );
}
