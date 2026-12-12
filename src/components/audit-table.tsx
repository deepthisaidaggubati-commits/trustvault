'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Download,
  Eye,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { OutcomeChip } from '@/components/ds/status-chip';
import { AUDIT_ACTIONS } from '@/lib/validation';
import { cn } from '@/lib/utils';

export type AuditOutcomeType = 'success' | 'denied' | 'failure';

export type SerializedAuditEntry = {
  seq: number;
  occurredAt: string;
  actorId: string | null;
  actorEmail: string | null;
  action: (typeof AUDIT_ACTIONS)[number];
  documentId: string | null;
  documentFilename: string | null;
  documentDeleted: boolean;
  targetUserId: string | null;
  targetUserEmail: string | null;
  outcome: AuditOutcomeType;
  ip: string | null;
  userAgent: string | null;
  details: Record<string, unknown>;
};

function formatUtcCompact(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

// Plain-language verb for each recorded action. The raw action code is still shown next to it.
const ACTION_INFO: Record<
  (typeof AUDIT_ACTIONS)[number],
  { verb: string; icon: LucideIcon }
> = {
  'user.signup': { verb: 'created an account', icon: UserPlus },
  'user.login': { verb: 'logged in', icon: LogIn },
  'user.login_failed': { verb: 'failed to log in', icon: KeyRound },
  'user.logout': { verb: 'logged out', icon: LogOut },
  'document.upload': { verb: 'uploaded', icon: Upload },
  'document.view': { verb: 'viewed', icon: Eye },
  'document.download': { verb: 'downloaded', icon: Download },
  'document.delete': { verb: 'deleted', icon: Trash2 },
  'share.grant': { verb: 'shared', icon: UserCheck },
  'share.update': { verb: 'changed access to', icon: Pencil },
  'share.revoke': { verb: 'revoked access to', icon: UserX },
  'access.denied': { verb: 'was denied access to', icon: ShieldAlert },
  'user.role_change': { verb: 'changed the role of', icon: ShieldCheck },
};

function actorText(entry: SerializedAuditEntry): string {
  if (entry.actorEmail) return entry.actorEmail;
  const emailDetail = entry.details?.email;
  if (typeof emailDetail === 'string' && emailDetail.length > 0) {
    return emailDetail;
  }
  return 'System';
}

function DocumentRef({ entry }: { entry: SerializedAuditEntry }) {
  if (!entry.documentId) return null;
  const label = entry.documentFilename ?? `${entry.documentId.slice(0, 8)}…`;
  if (entry.documentDeleted) {
    return (
      <span className="text-ink-muted">
        {label} <span className="text-xs">(deleted)</span>
      </span>
    );
  }
  return (
    <Link
      href={`/documents/${entry.documentId}`}
      prefetch={false}
      className="text-ink font-medium underline-offset-4 hover:underline"
    >
      {label}
    </Link>
  );
}

function targetText(entry: SerializedAuditEntry): string | null {
  if (entry.targetUserEmail) return entry.targetUserEmail;
  if (entry.targetUserId) return `${entry.targetUserId.slice(0, 8)}…`;
  return null;
}

function TimestampCell({
  occurredAt,
  mounted,
}: {
  occurredAt: string;
  mounted: boolean;
}) {
  const localText = mounted
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(occurredAt))
    : formatUtcCompact(occurredAt);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={occurredAt}
          tabIndex={0}
          className="text-ink-muted cursor-help font-mono text-xs whitespace-nowrap"
        >
          {localText}
        </time>
      </TooltipTrigger>
      <TooltipContent>
        <span className="font-mono text-xs">{occurredAt}</span>
      </TooltipContent>
    </Tooltip>
  );
}

function iconTone(action: SerializedAuditEntry['action'], failed: boolean) {
  if (failed || action === 'access.denied' || action === 'user.login_failed') {
    return 'border-danger/30 bg-danger/10 text-danger';
  }
  if (action === 'document.delete' || action === 'share.revoke') {
    return 'border-warning/30 bg-warning/10 text-warning';
  }
  if (
    action === 'share.grant' ||
    action === 'user.signup' ||
    action === 'user.role_change'
  ) {
    return 'border-brand/30 bg-brand/10 text-brand';
  }
  return 'border-line bg-surface-2 text-ink-muted';
}

function AuditRow({
  entry,
  mounted,
  hideDocument,
}: {
  entry: SerializedAuditEntry;
  mounted: boolean;
  hideDocument: boolean;
}) {
  const info = ACTION_INFO[entry.action];
  const Icon = info?.icon ?? ScrollText;
  const target = targetText(entry);
  const failed = entry.outcome !== 'success';
  const preposition =
    entry.action === 'share.grant'
      ? 'with'
      : entry.action.startsWith('share.')
        ? 'for'
        : '';

  return (
    <li
      className={cn(
        'border-line hover:bg-surface-2/60 relative flex gap-3 border-b px-4 py-3.5 transition-colors duration-(--duration-fast) last:border-b-0',
        failed && 'border-l-danger bg-danger/[0.03] border-l-2',
      )}
    >
      <div className="relative flex flex-col items-center">
        <span
          className={cn(
            'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border transition-transform duration-(--duration-fast) hover:scale-105',
            iconTone(entry.action, failed),
          )}
          aria-hidden="true"
        >
          <Icon className="size-4" />
        </span>
        <span
          className="bg-line/70 mt-1.5 w-px flex-1"
          aria-hidden="true"
        />
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-ink text-sm leading-snug break-words">
          <span className="font-medium">{actorText(entry)}</span>{' '}
          <span className="text-ink-muted">{info?.verb ?? entry.action}</span>{' '}
          {!hideDocument && <DocumentRef entry={entry} />}
          {hideDocument && entry.documentId && (
            <span className="text-ink-muted">this document</span>
          )}
          {target && (
            <>
              {' '}
              <span className="text-ink-muted">{preposition}</span>{' '}
              <span className="font-medium break-all">{target}</span>
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <code className="border-line bg-surface-2 text-ink rounded-sm border px-1.5 py-0.5 font-mono text-[11px]">
            {entry.action}
          </code>
          <OutcomeChip outcome={entry.outcome} />
          <TimestampCell occurredAt={entry.occurredAt} mounted={mounted} />
        </div>
        <details className="group text-xs">
          <summary className="text-ink-muted hover:text-ink inline-flex w-fit cursor-pointer list-none items-center gap-1 select-none transition-colors">
            <ChevronRight
              className="size-3.5 transition-transform duration-(--duration-fast) group-open:rotate-90"
              aria-hidden="true"
            />
            <span className="underline-offset-4 group-open:underline">
              Details
            </span>
          </summary>
          <dl className="border-line bg-surface-2/70 text-ink-muted mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-md border px-3 py-2 font-mono text-[11px]">
            <dt>Entry</dt>
            <dd className="text-ink">#{entry.seq}</dd>
            <dt>IP</dt>
            <dd className="text-ink break-all">{entry.ip ?? '—'}</dd>
            <dt>Agent</dt>
            <dd className="text-ink break-all">{entry.userAgent ?? '—'}</dd>
          </dl>
        </details>
      </div>
    </li>
  );
}

const emptySubscribe = () => () => {};

export function AuditTable({
  endpoint,
  initialEntries,
  initialNextCursor,
  hideDocumentColumn = false,
}: {
  endpoint: string;
  initialEntries: SerializedAuditEntry[];
  initialNextCursor: number | null;
  hideDocumentColumn?: boolean;
}) {
  const [entries, setEntries] =
    useState<SerializedAuditEntry[]>(initialEntries);
  const [nextCursor, setNextCursor] = useState<number | null>(
    initialNextCursor,
  );
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  async function fetchAuditPage(params: {
    action: string;
    cursor: number | null;
    append: boolean;
  }) {
    const query = new URLSearchParams();
    if (params.cursor !== null) {
      query.set('cursor', String(params.cursor));
    }
    if (params.action !== 'all') {
      query.set('action', params.action);
    }
    const qs = query.toString();
    const url = qs ? `${endpoint}?${qs}` : endpoint;

    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      entries: SerializedAuditEntry[];
      nextCursor: number | null;
    };

    if (params.append) {
      setEntries((prev) => [...prev, ...data.entries]);
    } else {
      setEntries(data.entries);
    }
    setNextCursor(data.nextCursor);
  }

  async function handleActionChange(value: string) {
    setActionFilter(value);
    setError(null);
    setLoadingFilter(true);
    try {
      await fetchAuditPage({ action: value, cursor: null, append: false });
    } catch {
      const msg = 'Unable to load filtered audit events.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoadingFilter(false);
    }
  }

  async function handleLoadMore() {
    if (nextCursor === null) return;
    setError(null);
    setLoadingMore(true);
    try {
      await fetchAuditPage({
        action: actionFilter,
        cursor: nextCursor,
        append: true,
      });
    } catch {
      const msg = 'Unable to load more audit events.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoadingMore(false);
    }
  }

  const allowedCount = entries.filter((e) => e.outcome === 'success').length;
  const blockedCount = entries.length - allowedCount;

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {entries.length > 0 && !hideDocumentColumn && (
          <dl className="surface-card animate-enter border-line bg-surface grid grid-cols-3 divide-x divide-[var(--line)] overflow-hidden rounded-xl border">
            <div className="px-4 py-3">
              <dt className="text-ink-muted text-[11px] uppercase tracking-wider">
                Loaded events
              </dt>
              <dd className="text-ink mt-1 font-mono text-base font-semibold">
                {entries.length}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-ink-muted text-[11px] uppercase tracking-wider">
                Allowed
              </dt>
              <dd className="text-success mt-1 font-mono text-base font-semibold">
                {allowedCount}
              </dd>
            </div>
            <div className="px-4 py-3">
              <dt className="text-ink-muted text-[11px] uppercase tracking-wider">
                Denied / Failed
              </dt>
              <dd
                className={cn(
                  'mt-1 font-mono text-base font-semibold',
                  blockedCount > 0 ? 'text-danger' : 'text-ink-muted',
                )}
              >
                {blockedCount}
              </dd>
            </div>
          </dl>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="audit-action-filter"
              className="text-ink-muted text-xs font-medium"
            >
              Action
            </label>
            <Select
              value={actionFilter}
              onValueChange={handleActionChange}
              disabled={loadingFilter}
            >
              <SelectTrigger
                id="audit-action-filter"
                aria-label="Filter by action"
                className="w-[210px]"
              >
                <SelectValue placeholder="All actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                {AUDIT_ACTIONS.map((action) => (
                  <SelectItem key={action} value={action}>
                    <span className="font-mono text-xs">{action}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {loadingFilter && (
              <Loader2
                className="text-ink-muted size-4 animate-spin"
                aria-hidden="true"
              />
            )}
          </div>
          <p className="text-ink-muted font-mono text-xs" aria-live="polite">
            Showing {entries.length}{' '}
            {entries.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="border-danger/30 bg-danger/8 text-danger rounded-md border px-3 py-2 text-xs"
          >
            {error}
          </div>
        )}

        {entries.length === 0 ? (
          <div className="surface-card border-line bg-surface rounded-xl border px-4 py-10 text-center">
            <p className="text-ink-muted text-sm">
              No audit events match the current filter.
            </p>
          </div>
        ) : (
          <ol
            className={cn(
              'stagger-list surface-card border-line bg-surface overflow-hidden rounded-xl border transition-opacity duration-(--duration-fast)',
              loadingFilter && 'opacity-60',
            )}
            aria-busy={loadingFilter}
          >
            {entries.map((entry) => (
              <AuditRow
                key={entry.seq}
                entry={entry}
                mounted={mounted}
                hideDocument={hideDocumentColumn}
              />
            ))}
          </ol>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-ink-muted flex items-center gap-1.5 text-xs">
            <Lock className="size-3.5" aria-hidden="true" />
            Append-only. Entries cannot be edited or deleted.
          </p>
          {nextCursor !== null && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadMore}
              disabled={loadingMore}
            >
              {loadingMore && (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              )}
              Load more
            </Button>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
