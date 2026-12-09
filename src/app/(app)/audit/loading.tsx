import { PageSkeleton } from '@/components/ds/page-skeleton';

export default function AuditLoading() {
  return <PageSkeleton label="Loading audit log" rows={6} />;
}
