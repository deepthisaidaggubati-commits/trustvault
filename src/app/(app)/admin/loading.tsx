import { PageSkeleton } from '@/components/ds/page-skeleton';

export default function AdminLoading() {
  return (
    <PageSkeleton
      label="Loading admin security console"
      rows={3}
      toolbar={false}
    />
  );
}
