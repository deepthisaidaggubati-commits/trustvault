'use client';

import Link from 'next/link';
import { ChevronRight, FileText } from 'lucide-react';
import { UploadDialog } from '@/components/upload-dialog';
import { EmptyState } from '@/components/ds/empty-state';
import { FileTypeIcon, fileKindLabel } from '@/components/ds/file-type-icon';
import { SharingChip } from '@/components/ds/status-chip';
import {
  ListToolbar,
  NoMatches,
  applyListParams,
  countByType,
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
  const typeCounts = countByType(documents);
  const privateCount = documents.filter((d) => d.shareCount === 0).length;
  const sharedCount = documents.length - privateCount;
  const totalBytes = documents.reduce((sum, d) => sum + d.sizeBytes, 0);

  return (
    <>
      <dl className="surface-card animate-enter border-line bg-surface mb-6 grid grid-cols-2 divide-x divide-y divide-[var(--line)] overflow-hidden rounded-xl border sm:grid-cols-4 sm:divide-y-0">
        {[
          { label: 'Total files', value: String(documents.length), accent: 'text-ink' },
          { label: 'Private', value: String(privateCount), accent: 'text-ink' },
          { label: 'Shared out', value: String(sharedCount), accent: 'text-brand' },
          {
            label: 'Vault footprint',
            value: formatBytes(totalBytes),
            accent: 'text-ink',
          },
        ].map((stat) => (
          <div key={stat.label} className="px-4 py-3.5">
            <dt className="text-ink-muted text-[11px] uppercase tracking-wider">
              {stat.label}
            </dt>
            <dd className={`mt-1 font-mono text-lg font-semibold ${stat.accent}`}>
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      <ListToolbar
        params={params}
        searchLabel="Search documents"
        totalCount={documents.length}
        matchedCount={rows.length}
        typeCounts={typeCounts}
      />
      {rows.length === 0 ? (
        <NoMatches onClear={params.clear} />
      ) : (
        <>
          {/* Desktop / tablet table */}
          <div className="surface-card animate-enter border-line bg-surface hidden overflow-hidden rounded-xl border md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-line bg-surface-2/60 text-ink-muted border-b text-left text-xs">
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
              <tbody className="stagger-list">
                {rows.map((doc) => (
                  <tr
                    key={doc.id}
                    className="border-line hover:bg-surface-2/90 group relative border-b transition-colors duration-(--duration-fast) last:border-b-0"
                  >
                    <td className="max-w-0 px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <FileTypeIcon mimeType={doc.mimeType} />
                        <div className="min-w-0">
                          {/* The link's ::after covers the row, so the whole row is clickable. */}
                          <Link
                            href={`/documents/${doc.id}`}
                            prefetch={false}
                            className="text-ink group-hover:text-brand block truncate font-medium transition-colors duration-(--duration-fast) after:absolute after:inset-0"
                          >
                            {doc.filename}
                          </Link>
                          <span className="text-ink-muted text-xs">
                            {fileKindLabel(doc.mimeType)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="text-ink-muted px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                      {formatBytes(doc.sizeBytes)}
                    </td>
                    <td className="text-ink-muted px-4 py-3.5 font-mono text-xs whitespace-nowrap">
                      {formatDate(doc.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className="inline-flex items-center justify-end gap-2">
                        <SharingChip count={doc.shareCount} />
                        <ChevronRight
                          className="text-ink-muted/60 group-hover:text-brand size-4 transition-transform duration-(--duration-fast) group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phones: one card per document */}
          <ul className="stagger-list space-y-2 md:hidden">
            {rows.map((doc) => (
              <li key={doc.id}>
                <Link
                  href={`/documents/${doc.id}`}
                  prefetch={false}
                  className="surface-card border-line bg-surface active:bg-surface-2 hover:border-brand/40 flex items-center gap-3 rounded-xl border p-3.5 transition-[border-color,background-color,transform] duration-(--duration-fast) active:scale-[0.99]"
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
