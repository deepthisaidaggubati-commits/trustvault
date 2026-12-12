import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ds/logo';

export type HeaderUser = {
  id: string;
  email: string;
  role: 'user' | 'admin';
};

// Header for public pages (landing, 404). Signed-in navigation lives in <AppShell>.
export function SiteHeader({ user }: { user?: HeaderUser | null }) {
  return (
    <header className="border-line bg-canvas/80 sticky top-0 z-40 border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href={user ? '/documents' : '/'}
          prefetch={false}
          aria-label="TrustVault home"
          className="rounded-md transition-opacity hover:opacity-90"
        >
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          {user ? (
            <Button asChild size="sm">
              <Link href="/documents" prefetch={false}>
                Open documents
                <ArrowRight
                  className="transition-transform duration-(--duration-fast) group-hover/button:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/login">Log in</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/signup">Sign up</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
