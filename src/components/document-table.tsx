'use client';

import Link from 'next/link';
import { FileText } from 'lucide-react';
import { UploadDialog } from '@/components/upload-dialog';
import { EmptyState } from '@/components/ds/empty-state';
import { FileTypeIcon, fileKindLabel } from '@/components/ds/file-type-icon';
import { SharingChip } from '@/components/ds/status-chip';
import {
  ListToolbar,
  NoMatches,
  applyListParams,
  formatBytes,
  formatDate,
  useListParams,
} from '@/components/ds/list-controls';

export type DocumentListRow = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
  shareCount: number;
};

export function DocumentTable({ documents }: { documents: DocumentListRow[] }) {
  const params = useListParams();

  if (documents.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="No documents yet. Upload your first file."
        description="Only you can see this until you share it."
        action={<UploadDialog triggerLabel="Upload your first file" />}
      />
    );
  }

  const rows = applyListParams(documents, params, (d) => d.createdAt);

  return (
    <>
      <ListToolbar params={params} searchLabel="Search documents" />
      {rows.length === 0 ? (
        <NoMatches onClear={params.clear} />
      ) : (
        <>
          {/* Desktop / tablet table */}
          <div className="border-line bg-surface hidden overflow-hidden rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-line text-ink-muted border-b text-left text-xs">
                  <th scope="col" className="w-1/2 px-4 py-3 font-medium">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Size
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Uploaded
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Sharing
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((doc) => (
                  <tr
                    key={doc.id}
                    className="border-line hover:bg-surface-2 group relative border-b transition-colors last:border-b-0"
                  >
                    <td className="max-w-0 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon mimeType={doc.mimeType} />
                        <div className="min-w-0">
                          {/* The link's ::after covers the row, so the whole row is clickable. */}
                          <Link
                            href={`/documents/${doc.id}`}
                            prefetch={false}
                            className="text-ink block truncate font-medium after:absolute after:inset-0 hover:underline hover:underline-offset-4"
                          >
                            {doc.filename}
                          </Link>
                          <span className="text-ink-muted text-xs">
                            {fileKindLabel(doc.mimeType)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="text-ink-muted px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {formatBytes(doc.sizeBytes)}
                    </td>
                    <td className="text-ink-muted px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {formatDate(doc.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <SharingChip count={doc.shareCount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one card per document */}
          <ul className="space-y-2 md:hidden">
            {rows.map((doc) => (
              <li key={doc.id}>
                <Link
                  href={`/documents/${doc.id}`}
                  prefetch={false}
                  className="border-line bg-surface active:bg-surface-2 flex items-center gap-3 rounded-lg border p-3.5 transition-colors"
                >
                  <FileTypeIcon mimeType={doc.mimeType} className="size-10" />
                  <div className="min-w-0 flex-1">
                    <span className="text-ink block truncate text-sm font-medium">
                      {doc.filename}
                    </span>
                    <span className="text-ink-muted mt-0.5 flex flex-wrap gap-x-3 font-mono text-xs">
                      <span>{formatBytes(doc.sizeBytes)}</span>
                      <span>{formatDate(doc.createdAt)}</span>
                    </span>
                  </div>
                  <SharingChip count={doc.shareCount} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
