import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { AuditTable } from '@/components/audit-table';
import { DeleteDocumentDialog } from '@/components/delete-document-dialog';
import { DocumentPreview } from '@/components/document-preview';
import { SharePanel } from '@/components/share-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
      <div className="space-y-4 py-12">
        <p className="text-destructive font-mono text-xs font-medium uppercase">
          403
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">Access denied</h1>
        <p className="text-muted-foreground text-sm">
          You do not have permission to view this document.
        </p>
        <Button asChild variant="outline">
          <Link href="/documents">Back to documents</Link>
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

  const accessBadge = myAccess.isOwner
    ? { label: 'Owner', variant: 'default' as const }
    : myAccess.share === 'download'
      ? { label: 'Download', variant: 'secondary' as const }
      : myAccess.share === 'view'
        ? { label: 'View only', variant: 'outline' as const }
        : { label: 'Admin metadata', variant: 'outline' as const };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <Link
            href={myAccess.isOwner ? '/documents' : '/shared'}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-xs"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {myAccess.isOwner
              ? 'Back to My Documents'
              : 'Back to Shared with me'}
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {doc.filename}
            </h1>
            <Badge variant={accessBadge.variant}>{accessBadge.label}</Badge>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {myAccess.canManage ? (
            <Tabs defaultValue="preview" className="space-y-4">
              <TabsList>
                <TabsTrigger value="preview">Preview</TabsTrigger>
                <TabsTrigger value="audit">Audit</TabsTrigger>
              </TabsList>
              <TabsContent value="preview">
                <Card className="border-border shadow-none">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold">
                      Preview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DocumentPreview
                      documentId={doc.id}
                      filename={doc.filename}
                      mimeType={doc.mimeType}
                      canView={myAccess.canView}
                    />
                  </CardContent>
                </Card>
              </TabsContent>
              <TabsContent value="audit">
                <Card className="border-border shadow-none">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold">
                      Document audit trail
                    </CardTitle>
                    <CardDescription>
                      Recorded access, sharing, and lifecycle events for this
                      document.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AuditTable
                      endpoint={`/api/documents/${doc.id}/audit`}
                      initialEntries={initialAuditEntries}
                      initialNextCursor={initialAuditCursor}
                      hideDocumentColumn
                    />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          ) : (
            <Card className="border-border shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold">
                  Preview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <DocumentPreview
                  documentId={doc.id}
                  filename={doc.filename}
                  mimeType={doc.mimeType}
                  canView={myAccess.canView}
                />
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card className="border-border shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Owner</p>
                <p className="text-foreground truncate font-mono text-xs">
                  {doc.ownerEmail}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Detected type</p>
                <p className="text-foreground font-mono text-xs">
                  {doc.mimeType}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Size</p>
                <p className="text-foreground font-mono text-xs">
                  {formatBytes(doc.sizeBytes)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Uploaded</p>
                <p className="text-foreground font-mono text-xs">
                  {`${doc.createdAt.toISOString().replace('T', ' ').slice(0, 19)} UTC`}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">SHA-256</p>
                <p className="text-muted-foreground font-mono text-[11px] break-all">
                  {doc.sha256}
                </p>
              </div>
            </CardContent>
          </Card>

          {(myAccess.canDownload || myAccess.canManage) && (
            <Card className="border-border shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold">
                  Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {myAccess.canDownload && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="w-full gap-2"
                  >
                    <a
                      href={`/api/documents/${doc.id}/download`}
                      download={doc.filename}
                    >
                      <Download className="size-4" aria-hidden="true" />
                      Download
                    </a>
                  </Button>
                )}
                {myAccess.canManage && (
                  <DeleteDocumentDialog
                    documentId={doc.id}
                    filename={doc.filename}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {myAccess.canManage && (
            <SharePanel documentId={doc.id} initialShares={initialShares} />
          )}
        </div>
      </div>
    </div>
  );
}
