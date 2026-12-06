import { Skeleton } from '@/components/ui/skeleton';

export default function SharedLoading() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading shared documents"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="border-border space-y-3 rounded-md border p-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}
