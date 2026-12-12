'use client';

import Link from 'next/link';
import { ChevronRight, Inbox } from 'lucide-react';
import { EmptyState } from '@/components/ds/empty-state';
import { FileTypeIcon, fileKindLabel } from '@/components/ds/file-type-icon';
import { AccessChip } from '@/components/ds/status-chip';
import {
  ListToolbar,
  NoMatches,
  applyListParams,
  countByType,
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
  const typeCounts = countByType(documents);
  const downloadCount = documents.filter(
    (d) => d.permission === 'download',
  ).length;
  const viewOnlyCount = documents.length - downloadCount;

  return (
    <>
      <dl className="surface-card animate-enter border-line bg-surface mb-6 grid grid-cols-3 divide-x divide-[var(--line)] overflow-hidden rounded-xl border">
        {[
          {
            label: 'Shared with you',
            value: String(documents.length),
            accent: 'text-ink',
          },
          {
            label: 'View & download',
            value: String(downloadCount),
            accent: 'text-brand',
          },
          {
            label: 'View only',
            value: String(viewOnlyCount),
            accent: 'text-ink-muted',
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
        searchLabel="Search shared documents"
        totalCount={documents.length}
        matchedCount={rows.length}
        typeCounts={typeCounts}
      />
      {rows.length === 0 ? (
        <NoMatches onClear={params.clear} />
      ) : (
        <>
          <div className="surface-card animate-enter border-line bg-surface hidden overflow-hidden rounded-xl border md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-line bg-surface-2/60 text-ink-muted border-b text-left text-xs">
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
                    <td className="text-ink-muted max-w-[220px] px-4 py-3.5 font-mono text-xs">
                      <span className="flex items-center gap-2">
                        <span
                          className="border-line bg-surface-2 text-ink inline-flex size-5 shrink-0 items-center justify-center rounded-full border font-sans text-[10px] font-semibold"
                          aria-hidden="true"
                        >
                          {doc.ownerEmail.slice(0, 1).toUpperCase()}
                        </span>
                        <span className="truncate">{doc.ownerEmail}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <AccessChip level={doc.permission} />
                    </td>
                    <td className="text-ink-muted px-4 py-3.5 text-right font-mono text-xs whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-2">
                        {formatDate(doc.grantedAt)}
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
