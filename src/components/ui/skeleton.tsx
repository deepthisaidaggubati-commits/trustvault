import { cn } from 'cn';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      className={cn('bg-surface-2 skeleton-shimmer rounded-md', className)}
      {...props}
    />
  );
}

export { Skeleton };
