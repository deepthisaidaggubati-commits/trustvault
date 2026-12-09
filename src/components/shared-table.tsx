'use client';

import Link from 'next/link';
import { Inbox } from 'lucide-react';
import { EmptyState } from '@/components/ds/empty-state';
import { FileTypeIcon, fileKindLabel } from '@/components/ds/file-type-icon';
import { AccessChip } from '@/components/ds/status-chip';
import {
  ListToolbar,
  NoMatches,
  applyListParams,
  formatDate,
  useListParams,
} from '@/components/ds/list-controls';

export type SharedListRow = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  ownerEmail: string;
  permission: 'view' | 'download';
  grantedAt: Date;
};

export function SharedTable({ documents }: { documents: SharedListRow[] }) {
  const params = useListParams();

  if (documents.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="No documents have been shared with you yet."
        description="When someone shares a document with your email address, it appears here."
      />
    );
  }

  const rows = applyListParams(documents, params, (d) => d.grantedAt);

  return (
    <>
      <ListToolbar params={params} searchLabel="Search shared documents" />
      {rows.length === 0 ? (
        <NoMatches onClear={params.clear} />
      ) : (
        <>
          <div className="border-line bg-surface hidden overflow-hidden rounded-lg border md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-line text-ink-muted border-b text-left text-xs">
                  <th scope="col" className="w-1/2 px-4 py-3 font-medium">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Owner
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Your access
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Shared on
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((doc) => (
                  <tr
                    key={doc.id}
                    className="border-line hover:bg-surface-2 relative border-b transition-colors last:border-b-0"
                  >
                    <td className="max-w-0 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon mimeType={doc.mimeType} />
                        <div className="min-w-0">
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
                    <td className="text-ink-muted max-w-[220px] truncate px-4 py-3 font-mono text-xs">
                      {doc.ownerEmail}
                    </td>
                    <td className="px-4 py-3">
                      <AccessChip level={doc.permission} />
                    </td>
                    <td className="text-ink-muted px-4 py-3 text-right font-mono text-xs whitespace-nowrap">
                      {formatDate(doc.grantedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
                    <span className="text-ink-muted mt-0.5 block truncate font-mono text-xs">
                      {doc.ownerEmail}
                    </span>
                  </div>
                  <AccessChip level={doc.permission} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
