import { Skeleton } from '@/components/ui/skeleton';

// Loading placeholder shaped like the page it replaces (title, toolbar, rows).
export function PageSkeleton({
  label,
  rows = 5,
  toolbar = true,
}: {
  label: string;
  rows?: number;
  toolbar?: boolean;
}) {
  return (
    <div aria-busy="true" aria-label={label}>
      <div className="mb-8 space-y-2.5">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {toolbar && (
        <div className="mb-4 flex gap-2">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="hidden h-10 w-36 sm:block" />
        </div>
      )}
      <div className="border-line bg-surface space-y-1 rounded-lg border p-2">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 p-2">
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
