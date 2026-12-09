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

export function ListToolbar({
  params,
  searchLabel,
  showSize = true,
}: {
  params: ReturnType<typeof useListParams>;
  searchLabel: string;
  showSize?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <Search
          className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label={searchLabel}
          placeholder="Search by name"
          defaultValue={params.q}
          onChange={(e) => params.setQ(e.target.value)}
          className="pl-9"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Select value={params.type} onValueChange={params.setType}>
          <SelectTrigger aria-label="Filter by type" className="w-full sm:w-36">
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
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <div className="border-line bg-surface flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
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
