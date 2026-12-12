'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { fileKind, type FileKind } from '@/components/ds/file-type-icon';

export type TypeFilter = 'all' | Exclude<FileKind, 'other'>;
export type SortKey = 'newest' | 'oldest' | 'name' | 'size';

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'pdf', label: 'PDF' },
  { value: 'image', label: 'Images' },
  { value: 'text', label: 'Text' },
];

// Search, filter and sort only reorder rows the server already returned for this user.
// They live in the URL so a view can be reloaded or bookmarked.
export function useListParams() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const q = params.get('q') ?? '';
  const rawType = params.get('type');
  const type: TypeFilter = TYPE_OPTIONS.some((o) => o.value === rawType)
    ? (rawType as TypeFilter)
    : 'all';
  const rawSort = params.get('sort');
  const sort: SortKey =
    rawSort === 'oldest' || rawSort === 'name' || rawSort === 'size'
      ? rawSort
      : 'newest';

  const set = useCallback(
    (key: string, value: string, fallback: string) => {
      const next = new URLSearchParams(params.toString());
      if (!value || value === fallback) next.delete(key);
      else next.set(key, value);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return {
    q,
    type,
    sort,
    setQ: (v: string) => set('q', v, ''),
    setType: (v: string) => set('type', v, 'all'),
    setSort: (v: string) => set('sort', v, 'newest'),
    clear: () => router.replace(pathname, { scroll: false }),
    active: q !== '' || type !== 'all',
  };
}

export function applyListParams<
  T extends { filename: string; mimeType: string; sizeBytes?: number },
>(
  rows: T[],
  { q, type, sort }: { q: string; type: TypeFilter; sort: SortKey },
  dateOf: (row: T) => Date,
): T[] {
  const needle = q.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      (!needle || r.filename.toLowerCase().includes(needle)) &&
      (type === 'all' || fileKind(r.mimeType) === type),
  );
  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'oldest':
        return dateOf(a).getTime() - dateOf(b).getTime();
      case 'name':
        return a.filename.localeCompare(b.filename);
      case 'size':
        return (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0);
      default:
        return dateOf(b).getTime() - dateOf(a).getTime();
    }
  });
}

export type TypeCounts = Record<TypeFilter, number>;

export function countByType<T extends { mimeType: string }>(
  rows: T[],
): TypeCounts {
  const counts: TypeCounts = { all: rows.length, pdf: 0, image: 0, text: 0 };
  for (const r of rows) {
    const k = fileKind(r.mimeType);
    if (k !== 'other') counts[k] += 1;
  }
  return counts;
}

export function ListToolbar({
  params,
  searchLabel,
  showSize = true,
  totalCount,
  matchedCount,
  typeCounts,
}: {
  params: ReturnType<typeof useListParams>;
  searchLabel: string;
  showSize?: boolean;
  totalCount?: number;
  matchedCount?: number;
  typeCounts?: TypeCounts;
}) {
  return (
    <div className="mb-4 space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={searchLabel}
            placeholder="Search by name"
            value={params.q}
            onChange={(e) => params.setQ(e.target.value)}
            className={params.q ? 'pr-9 pl-9' : 'pl-9'}
          />
          {params.q && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => params.setQ('')}
              aria-label="Clear search"
              className="text-ink-muted hover:text-ink animate-pop absolute top-1/2 right-1.5 -translate-y-1/2"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select value={params.type} onValueChange={params.setType}>
            <SelectTrigger
              aria-label="Filter by type"
              className="w-full sm:w-36"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={params.sort} onValueChange={params.setSort}>
            <SelectTrigger aria-label="Sort" className="w-full sm:w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="name">Name A–Z</SelectItem>
              {showSize && <SelectItem value="size">Largest first</SelectItem>}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {typeCounts ? (
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Quick type filters"
          >
            {TYPE_OPTIONS.map((o) => {
              const count = typeCounts[o.value];
              const active = params.type === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => params.setType(o.value)}
                  aria-pressed={active}
                  className={
                    active
                      ? 'border-brand/50 bg-brand/12 text-ink inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium shadow-[0_0_16px_-6px_var(--brand)] transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:scale-[0.97]'
                      : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:scale-[0.97]'
                  }
                >
                  <span>{o.label}</span>
                  <span
                    className={
                      active
                        ? 'text-brand font-mono text-[11px]'
                        : 'text-ink-muted/80 font-mono text-[11px]'
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <span />
        )}

        {typeof totalCount === 'number' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <p className="text-ink-muted font-mono" aria-live="polite">
              {params.active && typeof matchedCount === 'number'
                ? `Showing ${matchedCount} of ${totalCount}`
                : `${totalCount} ${totalCount === 1 ? 'document' : 'documents'}`}
            </p>
            {params.active && (
              <button
                type="button"
                onClick={params.clear}
                className="text-brand hover:text-ink inline-flex items-center gap-1 transition-colors"
              >
                <X className="size-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <div className="surface-card animate-enter border-line bg-surface flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
      <p className="text-ink text-sm font-medium">No documents match.</p>
      <Button variant="outline" size="sm" onClick={onClear}>
        <X aria-hidden="true" />
        Clear filters
      </Button>
    </div>
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
