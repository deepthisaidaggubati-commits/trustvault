import Link from 'next/link';
import { ArrowRight, Lock, RotateCcw, FileCheck2 } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { PageContainer } from '@/components/page-container';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getCurrentUser } from '@/server/services/users';

export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  // Reading session checks cookies() -> dynamic SSR so proxy CSP nonces apply,
  // and lets signed-in users jump straight to their vault.
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader user={user} />
      <PageContainer className="flex flex-col justify-center py-14 sm:py-24">
        <section className="max-w-2xl space-y-6">
          <p className="text-primary font-mono text-xs font-medium tracking-wider uppercase">
            Confidential Document Vault
          </p>
          <h1 className="text-foreground text-3xl font-semibold tracking-tight sm:text-4xl">
            Share sensitive files with server-enforced control and verifiable
            history.
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            Documents stay private to their owner until explicitly shared with
            named colleagues. Revocation takes effect immediately on every
            request, and every security event is recorded in an append-only,
            hash-chained audit trail.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {user ? (
              <Button asChild size="lg" className="gap-2">
                <Link href="/documents" prefetch={false}>
                  Open My Documents
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link href="/signup">Create account</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link href="/login">Log in</Link>
                </Button>
              </>
            )}
          </div>
        </section>

        <section className="mt-14 grid gap-4 sm:grid-cols-3">
          <Card className="border-border shadow-none">
            <CardHeader className="pb-2">
              <Lock className="text-primary mb-2 size-4" aria-hidden="true" />
              <CardTitle className="text-base font-semibold">
                Private by default
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground text-sm leading-relaxed">
              Only you can see a file until you share it. Every byte is
              encrypted at rest and checked against live database permissions.
            </CardContent>
          </Card>

          <Card className="border-border shadow-none">
            <CardHeader className="pb-2">
              <RotateCcw
                className="text-primary mb-2 size-4"
                aria-hidden="true"
              />
              <CardTitle className="text-base font-semibold">
                Immediate revocation
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground text-sm leading-relaxed">
              No presigned URLs, no public links, and no cached responses.
              Revoking access stops every path on the very next request.
            </CardContent>
          </Card>

          <Card className="border-border shadow-none">
            <CardHeader className="pb-2">
              <FileCheck2
                className="text-primary mb-2 size-4"
                aria-hidden="true"
              />
              <CardTitle className="text-base font-semibold">
                Append-only audit
              </CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground text-sm leading-relaxed">
              Uploads, shares, revocations, views, downloads, and logins are
              hash-chained in Postgres. Entries cannot be edited or deleted.
            </CardContent>
          </Card>
        </section>
      </PageContainer>
    </div>
  );
}
