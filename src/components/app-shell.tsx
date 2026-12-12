'use client';

import { useSyncExternalStore, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { motion } from 'motion/react';
import {
  FileText,
  Inbox,
  Lock,
  ScrollText,
  ShieldCheck,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ChevronsUpDown,
  type LucideIcon,
} from 'lucide-react';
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Logo, LogoMark } from '@/components/ds/logo';
import { cn } from '@/lib/utils';

export type ShellUser = {
  id: string;
  email: string;
  role: 'user' | 'admin';
};

type NavItem = { href: string; label: string; icon: LucideIcon };

function navFor(user: ShellUser): NavItem[] {
  return [
    { href: '/documents', label: 'Documents', icon: FileText },
    { href: '/shared', label: 'Shared', icon: Inbox },
    { href: '/audit', label: 'Audit', icon: ScrollText },
    // The Admin link is hidden for non-admins as a convenience only; /admin and /api/admin/*
    // check the role on the server for every request.
    ...(user.role === 'admin'
      ? [{ href: '/admin', label: 'Admin', icon: ShieldCheck }]
      : []),
  ];
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Sidebar collapse is a purely visual preference, kept in localStorage (never a cookie).
const COLLAPSE_KEY = 'tv-sidebar-collapsed';
const collapseListeners = new Set<() => void>();
function subscribeCollapse(cb: () => void) {
  collapseListeners.add(cb);
  return () => collapseListeners.delete(cb);
}
function readCollapse() {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}
function writeCollapse(value: boolean) {
  try {
    window.localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0');
  } catch {
    // Storage may be unavailable (private mode); the toggle still works for this page view.
  }
  collapseListeners.forEach((cb) => cb());
}

function useLogout() {
  const router = useRouter();
  return async function logout() {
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
  };
}

function initials(email: string) {
  return email.slice(0, 1).toUpperCase();
}

function AccountMenu({
  user,
  compact,
  side = 'bottom',
}: {
  user: ShellUser;
  compact?: boolean;
  side?: 'top' | 'bottom';
}) {
  const logout = useLogout();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className={cn(
            'group/account hover:bg-accent aria-expanded:bg-accent flex min-w-0 items-center gap-2.5 rounded-md text-left transition-colors duration-(--duration-fast)',
            compact ? 'size-10 justify-center' : 'h-11 w-full px-2',
          )}
        >
          <span
            className="text-canvas flex size-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[var(--brand)] to-[var(--rose)] text-xs font-semibold ring-1 ring-white/15 transition-[transform,box-shadow] duration-(--duration-fast) group-hover/account:scale-105 group-hover/account:shadow-[0_0_12px_-2px_var(--brand)]"
            aria-hidden="true"
          >
            {initials(user.email)}
          </span>
          {!compact && (
            <>
              <span className="min-w-0 flex-1">
                <span className="text-ink block truncate text-[0.8125rem] font-medium">
                  {user.email}
                </span>
                <span className="text-ink-muted block text-xs capitalize">
                  {user.role}
                </span>
              </span>
              <ChevronsUpDown
                className="text-ink-muted size-4 shrink-0"
                aria-hidden="true"
              />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={compact ? 'end' : 'start'}
        side={side}
        className="w-60"
      >
        <DropdownMenuLabel className="flex flex-col gap-1.5">
          <span className="text-ink-muted truncate font-mono text-xs font-normal">
            {user.email}
          </span>
          <Badge
            variant={user.role === 'admin' ? 'brand' : 'secondary'}
            className="capitalize"
          >
            {user.role}
          </Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={logout}
          className="text-danger focus:text-danger"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function routeTitle(pathname: string): string {
  if (pathname.startsWith('/documents/')) return 'Document inspector';
  if (pathname.startsWith('/documents')) return 'Vault · My documents';
  if (pathname.startsWith('/shared')) return 'Shared with me';
  if (pathname.startsWith('/audit')) return 'Audit ledger';
  if (pathname.startsWith('/admin')) return 'Integrity console';
  return 'TrustVault';
}

function SidebarLink({
  item,
  active,
  collapsed,
  onNavigate,
  layoutPrefix = 'sidebar',
}: {
  item: NavItem;
  active: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
  layoutPrefix?: string;
}) {
  const Icon = item.icon;
  const link = (
    <Link
      href={item.href}
      prefetch={false}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group/nav relative flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors duration-(--duration-fast)',
        active ? 'text-ink' : 'text-ink-muted hover:bg-accent hover:text-ink',
        collapsed && 'justify-center px-0',
      )}
    >
      {active && (
        <motion.span
          layoutId={`${layoutPrefix}-active-bg`}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="bg-brand/12 border-brand/20 absolute inset-0 -z-10 rounded-md border shadow-[inset_0_1px_0_rgb(255_255_255/0.05)]"
          aria-hidden="true"
        />
      )}
      {active && (
        <motion.span
          layoutId={`${layoutPrefix}-active-rail`}
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="bg-brand absolute top-2 bottom-2 left-0 w-0.5 rounded-full shadow-[0_0_10px_var(--brand)]"
          aria-hidden="true"
        />
      )}
      <Icon
        className={cn(
          'size-4 shrink-0 transition-transform duration-(--duration-fast) group-hover/nav:translate-x-0.5',
          active && 'text-brand',
        )}
        aria-hidden="true"
      />
      {/* Collapsed rail keeps the accessible name via sr-only text. */}
      <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const items = navFor(user);
  const collapsed = useSyncExternalStore(
    subscribeCollapse,
    readCollapse,
    () => false,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="bg-app-glow flex min-h-dvh">
      <a
        href="#main"
        className="bg-ink text-surface sr-only z-50 rounded-md px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop (>= 1024px): collapsible sidebar. First in the DOM so it is the primary nav. */}
      <aside
        className={cn(
          'border-line bg-surface sticky top-0 hidden h-dvh shrink-0 flex-col border-r transition-[width] duration-(--duration-base) ease-(--ease-out) lg:flex',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        <div
          className={cn(
            'flex h-14 items-center',
            collapsed ? 'justify-center' : 'justify-between px-4',
          )}
        >
          <Link
            href="/documents"
            prefetch={false}
            aria-label="TrustVault home"
            className="rounded-md"
          >
            {collapsed ? <LogoMark /> : <Logo />}
          </Link>
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => writeCollapse(true)}
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose aria-hidden="true" />
            </Button>
          )}
        </div>
        <nav
          aria-label="Primary"
          className={cn(
            'flex flex-1 flex-col gap-0.5 py-2',
            collapsed ? 'px-3' : 'px-3',
          )}
        >
          {items.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={isActive(pathname, item.href)}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <div
          className={cn(
            'border-line flex flex-col gap-1 border-t p-3',
            collapsed && 'items-center',
          )}
        >
          {collapsed && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => writeCollapse(false)}
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen aria-hidden="true" />
            </Button>
          )}
          <AccountMenu user={user} compact={collapsed} side="top" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Tablet and phone: top bar. Tablet gets a menu drawer; phones use the bottom tab bar. */}
        <header className="border-line bg-surface/85 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <DialogPrimitive.Root
              open={drawerOpen}
              onOpenChange={setDrawerOpen}
            >
              <DialogPrimitive.Trigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="-ml-2 hidden md:inline-flex"
                  aria-label="Open navigation"
                >
                  <Menu aria-hidden="true" />
                </Button>
              </DialogPrimitive.Trigger>
              <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/45" />
                <DialogPrimitive.Content className="bg-surface border-line data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r duration-(--duration-base) outline-none">
                  <div className="flex h-14 items-center justify-between px-4">
                    <DialogPrimitive.Title asChild>
                      <span>
                        <Logo />
                      </span>
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="sr-only">
                      Main navigation
                    </DialogPrimitive.Description>
                    <DialogPrimitive.Close asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Close navigation"
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </DialogPrimitive.Close>
                  </div>
                  <nav
                    aria-label="Drawer"
                    className="flex flex-1 flex-col gap-0.5 px-3 py-2"
                  >
                    {items.map((item) => (
                      <SidebarLink
                        key={item.href}
                        item={item}
                        active={isActive(pathname, item.href)}
                        onNavigate={() => setDrawerOpen(false)}
                        layoutPrefix="drawer"
                      />
                    ))}
                  </nav>
                </DialogPrimitive.Content>
              </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
            <Link
              href="/documents"
              prefetch={false}
              aria-label="TrustVault home"
              className="rounded-md"
            >
              <Logo />
            </Link>
          </div>
          <AccountMenu user={user} compact />
        </header>

        {/* Desktop utility bar: keeps navigation context + security state anchored without height bloat */}
        <div className="border-line/70 bg-canvas/70 hidden h-11 items-center justify-between border-b px-10 backdrop-blur-sm lg:flex">
          <span className="text-ink-muted font-mono text-xs">
            {routeTitle(pathname)}
          </span>
          <span className="text-ink-muted inline-flex items-center gap-2 font-mono text-[11px]">
            <span
              className="bg-success pulse-dot size-1.5 rounded-full"
              aria-hidden="true"
            />
            <Lock className="text-brand size-3" aria-hidden="true" />
            Server-checked authz · Zero client trust
          </span>
        </div>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 outline-none sm:px-6 md:pb-12 lg:px-10 lg:pt-8"
        >
          {children}
        </main>
      </div>

      {/* Phones (< 768px): bottom tab bar, thumb-reachable, clear of the home indicator. */}
      <nav
        aria-label="Tabs"
        className="border-line bg-surface/95 safe-bottom fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md md:hidden"
      >
        <ul
          className="grid"
          style={{
            gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors duration-(--duration-fast)',
                    active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-tab-indicator"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="bg-brand absolute top-0 h-0.5 w-8 rounded-full shadow-[0_0_8px_var(--brand)]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={cn(
                      'size-5 transition-transform duration-(--duration-fast)',
                      active && 'text-brand scale-105 stroke-[2.25]',
                    )}
                    aria-hidden="true"
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
