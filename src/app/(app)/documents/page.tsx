import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { DocumentTable } from '@/components/document-table';
import { Skeleton } from '@/components/ui/skeleton';
import { UploadDialog } from '@/components/upload-dialog';
import { PageHeader } from '@/components/ds/page-header';
import { listOwned } from '@/server/services/documents';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

async function OwnedDocumentsSection() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const docs = await listOwned(user);
  return (
    <DocumentTable
      documents={docs.map((d) => ({
        id: d.id,
        filename: d.filename,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        createdAt: d.createdAt,
        shareCount: d.shareCount,
      }))}
    />
  );
}

function DocumentsTableSkeleton() {
  return (
    <div
      className="border-line bg-surface space-y-1 rounded-lg border p-2"
      aria-busy="true"
      aria-label="Loading documents"
    >
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-2">
          <Skeleton className="size-8 shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/5" />
          </div>
          <Skeleton className="hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

export default async function DocumentsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <>
      <PageHeader
        title="My documents"
        description="Only you can see these until you share them."
        actions={<UploadDialog />}
      />

      {/* Use Suspense here instead of documents/loading.tsx so /documents/[id]
          still sends a true HTTP 404 before streaming when notFound() runs. */}
      <Suspense fallback={<DocumentsTableSkeleton />}>
        <OwnedDocumentsSection />
      </Suspense>
    </>
  );
}
