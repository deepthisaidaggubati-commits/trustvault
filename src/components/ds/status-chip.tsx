import { CircleCheck, CircleX, Download, Eye, Lock, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

// Status is never colour-only: each chip carries an icon and a word.
export function OutcomeChip({ outcome }: { outcome: string }) {
  if (outcome === 'success') {
    return (
      <Badge variant="success">
        <CircleCheck aria-hidden="true" />
        Allowed
      </Badge>
    );
  }
  return (
    <Badge variant="destructive">
      <CircleX aria-hidden="true" />
      {outcome === 'denied' ? 'Denied' : 'Failed'}
    </Badge>
  );
}

export function AccessChip({
  level,
}: {
  level: 'owner' | 'admin' | 'view' | 'download' | 'metadata';
}) {
  switch (level) {
    case 'owner':
      return <Badge variant="default">Owner</Badge>;
    case 'admin':
      return <Badge variant="brand">Admin</Badge>;
    case 'download':
      return (
        <Badge variant="secondary">
          <Download aria-hidden="true" />
          View &amp; download
        </Badge>
      );
    case 'view':
      return (
        <Badge variant="secondary">
          <Eye aria-hidden="true" />
          View only
        </Badge>
      );
    default:
      return <Badge variant="outline">Metadata only</Badge>;
  }
}

export function SharingChip({ count }: { count: number }) {
  return count > 0 ? (
    <Badge variant="secondary">
      <Users aria-hidden="true" />
      Shared with {count}
    </Badge>
  ) : (
    <Badge variant="outline">
      <Lock aria-hidden="true" />
      Private
    </Badge>
  );
}
