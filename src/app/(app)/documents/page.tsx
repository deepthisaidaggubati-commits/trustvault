import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { DocumentTable } from '@/components/document-table';
import { Skeleton } from '@/components/ui/skeleton';
import { UploadDialog } from '@/components/upload-dialog';
import { listOwned } from '@/server/services/documents';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

async function OwnedDocumentsSection() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const docs = await listOwned(user);
  return <DocumentTable documents={docs} />;
}

function DocumentsTableSkeleton() {
  return (
    <div
      className="border-border space-y-3 rounded-md border p-4"
      aria-busy="true"
      aria-label="Loading documents"
    >
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

export default async function DocumentsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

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

      {/* Use Suspense here instead of documents/loading.tsx so /documents/[id]
          still sends a true HTTP 404 before streaming when notFound() runs. */}
      <Suspense fallback={<DocumentsTableSkeleton />}>
        <OwnedDocumentsSection />
      </Suspense>
    </div>
  );
}
