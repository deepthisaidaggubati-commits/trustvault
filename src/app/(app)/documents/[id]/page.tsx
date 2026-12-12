import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Ban, Download, ShieldX } from 'lucide-react';
import { AuditTable } from '@/components/audit-table';
import { DeleteDocumentDialog } from '@/components/delete-document-dialog';
import { DocumentPreview } from '@/components/document-preview';
import { SharePanel } from '@/components/share-panel';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CopyButton } from '@/components/ds/copy-button';
import { FileTypeIcon } from '@/components/ds/file-type-icon';
import { AccessChip } from '@/components/ds/status-chip';
import { requestMetaFromHeaders } from '@/server/security/request-meta';
import { listForDocument } from '@/server/services/audit';
import { getDocumentForActor } from '@/server/services/documents';
import { listShares } from '@/server/services/shares';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;
  const meta = requestMetaFromHeaders(await headers());
  const result = await getDocumentForActor(user, id, meta);

  if (result.kind === 'not_found') {
    notFound();
  }

  if (result.kind === 'forbidden') {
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
            You do not have permission to view this document.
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

  const { doc, myAccess } = result;
  const [sharesRes, auditRes] = myAccess.canManage
    ? await Promise.all([
        listShares(user, doc.id, meta),
        listForDocument(user, doc.id, {}, meta),
      ])
    : [null, null];

  const initialShares =
    sharesRes?.kind === 'ok'
      ? sharesRes.shares.map((s) => ({
          granteeId: s.granteeId,
          email: s.email,
          permission: s.permission,
        }))
      : [];

  const initialAuditEntries =
    auditRes?.kind === 'ok'
      ? auditRes.entries.map((entry) => ({
          ...entry,
          occurredAt: entry.occurredAt.toISOString(),
        }))
      : [];
  const initialAuditCursor =
    auditRes?.kind === 'ok' ? auditRes.nextCursor : null;

  const accessLevel = myAccess.isOwner
    ? ('owner' as const)
    : myAccess.share === 'download'
      ? ('download' as const)
      : myAccess.share === 'view'
        ? ('view' as const)
        : ('metadata' as const);

  const details = (
    <dl className="surface-card divide-line border-line bg-surface divide-y overflow-hidden rounded-xl border text-sm">
      {[
        { term: 'Owner', value: doc.ownerEmail, copy: false },
        { term: 'Detected type', value: doc.mimeType, copy: false },
        { term: 'Size', value: formatBytes(doc.sizeBytes), copy: false },
        {
          term: 'Uploaded',
          value: `${doc.createdAt.toISOString().replace('T', ' ').slice(0, 19)} UTC`,
          copy: false,
        },
      ].map((row) => (
        <div
          key={row.term}
          className="hover:bg-surface-2/50 grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 px-4 py-3 transition-colors duration-(--duration-fast)"
        >
          <dt className="text-ink-muted">{row.term}</dt>
          <dd className="text-ink truncate font-mono text-xs leading-5">
            {row.value}
          </dd>
        </div>
      ))}
      <div className="space-y-2 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-ink-muted">SHA-256</dt>
          <CopyButton value={doc.sha256} label="Copy hash" />
        </div>
        <dd className="border-line bg-surface-2/70 text-ink rounded-md border px-2.5 py-2 font-mono text-[11px] leading-relaxed break-all">
          {doc.sha256}
        </dd>
      </div>
    </dl>
  );

  return (
    <div className="animate-enter space-y-6">
      <Link
        href={myAccess.isOwner ? '/documents' : '/shared'}
        prefetch={false}
        className="group text-ink-muted hover:text-ink inline-flex items-center gap-1.5 text-sm transition-colors duration-(--duration-fast)"
      >
        <ArrowLeft
          className="size-4 transition-transform duration-(--duration-fast) group-hover:-translate-x-0.5"
          aria-hidden="true"
        />
        {myAccess.isOwner ? 'My documents' : 'Shared with me'}
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <FileTypeIcon mimeType={doc.mimeType} className="size-11" />
          <div className="min-w-0 space-y-1.5">
            <h1 className="text-ink text-xl font-semibold tracking-[-0.02em] break-all sm:text-2xl">
              {doc.filename}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <AccessChip level={accessLevel} />
              <span className="text-ink-muted font-mono text-xs">
                {formatBytes(doc.sizeBytes)} ·{' '}
                {doc.createdAt.toISOString().slice(0, 10)}
              </span>
            </div>
          </div>
        </div>
        {(myAccess.canDownload ||
          myAccess.canManage ||
          myAccess.share === 'view') && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* Shown only when the server says this user may download; the download route re-checks. */}
            {myAccess.canDownload && (
              <Button asChild>
                <a
                  href={`/api/documents/${doc.id}/download`}
                  download={doc.filename}
                >
                  <Download
                    className="transition-transform duration-(--duration-fast) group-hover/button:translate-y-0.5"
                    aria-hidden="true"
                  />
                  Download
                </a>
              </Button>
            )}
            {!myAccess.canDownload && myAccess.share === 'view' && (
              <span className="border-line bg-surface-2 text-ink-muted inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium">
                <Ban className="text-warning size-3.5" aria-hidden="true" />
                Download restricted
              </span>
            )}
            {myAccess.canManage && (
              <DeleteDocumentDialog
                documentId={doc.id}
                filename={doc.filename}
              />
            )}
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
        <section aria-label="Preview" className="min-w-0">
          <DocumentPreview
            documentId={doc.id}
            filename={doc.filename}
            mimeType={doc.mimeType}
            canView={myAccess.canView}
          />
        </section>

        <aside className="min-w-0 lg:sticky lg:top-6">
          {myAccess.canManage ? (
            // Access and Audit tabs exist only for the owner/admin; the APIs behind them check again.
            <Tabs defaultValue="access" className="gap-5">
              <TabsList>
                <TabsTrigger value="access">Access</TabsTrigger>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="audit">Audit</TabsTrigger>
              </TabsList>
              <TabsContent value="access">
                <SharePanel documentId={doc.id} initialShares={initialShares} />
              </TabsContent>
              <TabsContent value="details">{details}</TabsContent>
              <TabsContent value="audit">
                <AuditTable
                  endpoint={`/api/documents/${doc.id}/audit`}
                  initialEntries={initialAuditEntries}
                  initialNextCursor={initialAuditCursor}
                  hideDocumentColumn
                />
              </TabsContent>
            </Tabs>
          ) : (
            <div className="space-y-3">
              <h2 className="text-ink text-sm font-medium">Details</h2>
              {details}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
