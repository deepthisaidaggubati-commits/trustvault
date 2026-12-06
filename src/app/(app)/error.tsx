'use client';

import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div role="alert" className="space-y-4 py-12">
      <div className="text-destructive flex items-center gap-2">
        <AlertTriangle className="size-4" aria-hidden="true" />
        <span className="font-mono text-xs font-medium uppercase">Error</span>
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Something went wrong
      </h1>
      <p className="text-muted-foreground max-w-md text-sm">
        Unable to load this page right now. Your session and data remain safe.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={reset} size="sm">
          Try again
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link href="/documents">Back to documents</Link>
        </Button>
      </div>
    </div>
  );
}
