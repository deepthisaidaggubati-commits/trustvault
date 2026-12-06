import { Skeleton } from '@/components/ui/skeleton';

export default function AdminLoading() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="Loading admin security console"
    >
      <div className="space-y-2">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-4 w-80" />
      </div>
      <Skeleton className="h-56 w-full rounded-md" />
    </div>
  );
}
