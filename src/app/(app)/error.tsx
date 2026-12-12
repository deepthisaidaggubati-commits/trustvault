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
    <div
      role="alert"
      className="surface-card animate-enter border-line bg-surface flex flex-col items-start gap-4 rounded-xl border p-6 sm:p-8"
    >
      <span className="border-danger/30 bg-danger/10 text-danger flex size-11 items-center justify-center rounded-full border shadow-[0_0_24px_-8px_var(--danger)]">
        <AlertTriangle className="size-5" aria-hidden="true" />
      </span>
      <div className="space-y-1.5">
        <h1 className="text-ink text-xl font-semibold tracking-[-0.02em]">
          Something went wrong
        </h1>
        <p className="text-ink-muted max-w-md text-sm leading-relaxed">
          This page could not be loaded. Nothing was changed. Try again, or go
          back to your documents.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/documents" prefetch={false}>
            Back to documents
          </Link>
        </Button>
      </div>
    </div>
  );
}
