import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn('mx-auto w-full max-w-5xl flex-1 px-4 py-8', className)}
    >
      {children}
    </main>
  );
}
