'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldCheck, LogOut, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export type HeaderUser = {
  id: string;
  email: string;
  role: 'user' | 'admin';
};

export function SiteHeader({ user }: { user?: HeaderUser | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok && res.status !== 401) {
        toast.error('Unable to sign out right now.');
        return;
      }
      toast.success('Signed out.');
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Network error while signing out.');
    }
  }

  const navItems = [
    { href: '/documents', label: 'Documents' },
    { href: '/shared', label: 'Shared' },
    { href: '/audit', label: 'Audit' },
    // UI hides Admin link for non-admins for UX only; /admin and /api/admin/* enforce role on the server.
    ...(user?.role === 'admin' ? [{ href: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <header className="border-border bg-background/80 supports-[backdrop-filter]:bg-background/65 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href={user ? '/documents' : '/'}
            className="text-foreground focus-visible:outline-ring flex items-center gap-2 text-base font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ShieldCheck
              className="text-primary size-5 shrink-0"
              aria-hidden="true"
            />
            <span>TrustVault</span>
          </Link>

          {user && (
            <nav
              aria-label="Primary"
              className="hidden items-center gap-1 sm:flex"
            >
              {navItems.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    className={cn(
                      'focus-visible:outline-ring rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                      active
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Account menu"
                  className="max-w-[165px] gap-2 sm:max-w-[240px]"
                >
                  <UserIcon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate font-mono text-xs">
                    {user.email}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex flex-col gap-1">
                  <span className="text-muted-foreground truncate font-mono text-xs font-normal">
                    {user.email}
                  </span>
                  <Badge
                    variant={user.role === 'admin' ? 'default' : 'secondary'}
                    className="w-fit"
                  >
                    {user.role}
                  </Badge>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="sm:hidden" />
                {navItems.map((item) => (
                  <DropdownMenuItem
                    key={item.href}
                    asChild
                    className="sm:hidden"
                  >
                    <Link href={item.href} prefetch={false}>
                      {item.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={handleLogout}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 size-4" aria-hidden="true" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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

      {user && (
        <nav
          aria-label="Mobile navigation"
          className="border-border bg-muted/20 border-t px-4 py-1.5 sm:hidden"
        >
          <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  className={cn(
                    'focus-visible:outline-ring rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                    active
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
