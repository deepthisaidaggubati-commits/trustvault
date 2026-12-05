import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { PageContainer } from '@/components/page-container';
import { Button } from '@/components/ui/button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <PageContainer className="flex flex-col items-start justify-center space-y-4 py-20">
        <p className="font-mono text-xs font-medium text-muted-foreground uppercase">404</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Page or document not found
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          The resource does not exist or you do not have access to it.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Return home</Link>
        </Button>
      </PageContainer>
    </div>
  );
}
