import Link from 'next/link';
import { FileQuestion } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { PageContainer } from '@/components/page-container';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <PageContainer className="flex flex-col items-center justify-center py-24 text-center">
        <span className="border-line bg-surface text-ink-muted mb-6 flex size-12 items-center justify-center rounded-full border">
          <FileQuestion className="size-5" aria-hidden="true" />
        </span>
        <p className="text-ink-muted font-mono text-xs">404</p>
        <h1 className="text-ink mt-2 text-2xl font-semibold tracking-[-0.02em]">
          Page or document not found
        </h1>
        {/* Same message for "missing" and "not yours": the UI never reveals that a document exists. */}
        <p className="text-ink-muted mt-2 max-w-md text-sm leading-relaxed">
          The resource does not exist or you do not have access to it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/documents" prefetch={false}>
              Go to documents
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Return home</Link>
          </Button>
        </div>
      </PageContainer>
    </div>
  );
}
