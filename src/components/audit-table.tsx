'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { AUDIT_ACTIONS } from '@/lib/validation';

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

function OutcomeBadge({ outcome }: { outcome: AuditOutcomeType }) {
  if (outcome === 'success') {
    return (
      <Badge
        variant="outline"
        className="border-teal-600/30 bg-teal-500/10 text-teal-700 dark:border-teal-400/40 dark:text-teal-300"
      >
        success
      </Badge>
    );
  }
  if (outcome === 'denied') {
    return <Badge variant="destructive">denied</Badge>;
  }
  return <Badge variant="secondary">failure</Badge>;
}

function ActorLabel({ entry }: { entry: SerializedAuditEntry }) {
  if (entry.actorEmail) {
    return (
      <span className="text-foreground font-mono text-xs break-all">
        {entry.actorEmail}
      </span>
    );
  }
  const emailDetail = entry.details?.email;
  if (typeof emailDetail === 'string' && emailDetail.length > 0) {
    return (
      <span className="text-muted-foreground font-mono text-xs break-all">
        {emailDetail}
      </span>
    );
  }
  return <span className="text-muted-foreground text-xs">—</span>;
}

function DocumentCell({ entry }: { entry: SerializedAuditEntry }) {
  if (!entry.documentId) {
    return <span className="text-muted-foreground text-xs">—</span>;
  }
  const label = entry.documentFilename ?? `${entry.documentId.slice(0, 8)}…`;
  if (!entry.documentDeleted) {
    return (
      <Link
        href={`/documents/${entry.documentId}`}
        prefetch={false}
        className="text-foreground focus-visible:outline-ring font-mono text-xs underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {label}
      </Link>
    );
  }
  return (
    <span className="text-muted-foreground font-mono text-xs">
      {label} (deleted)
    </span>
  );
}

function TargetUserCell({ entry }: { entry: SerializedAuditEntry }) {
  if (entry.targetUserEmail) {
    return (
      <span className="text-foreground font-mono text-xs break-all">
        {entry.targetUserEmail}
      </span>
    );
  }
  if (entry.targetUserId) {
    return (
      <span className="text-muted-foreground font-mono text-xs">
        {entry.targetUserId.slice(0, 8)}…
      </span>
    );
  }
  return <span className="text-muted-foreground text-xs">—</span>;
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
        dateStyle: 'short',
        timeStyle: 'medium',
      }).format(new Date(occurredAt))
    : formatUtcCompact(occurredAt);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={occurredAt}
          className="text-foreground cursor-help font-mono text-xs whitespace-nowrap"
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

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="audit-action-filter"
              className="text-muted-foreground text-xs font-medium"
            >
              Filter action
            </label>
            <Select
              value={actionFilter}
              onValueChange={handleActionChange}
              disabled={loadingFilter}
            >
              <SelectTrigger
                id="audit-action-filter"
                aria-label="Filter by action"
                className="h-8 w-[200px] text-xs"
              >
                <SelectValue placeholder="All actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                {AUDIT_ACTIONS.map((action) => (
                  <SelectItem key={action} value={action} className="font-mono">
                    {action}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {loadingFilter && (
              <Loader2
                className="text-muted-foreground size-4 animate-spin"
                aria-hidden="true"
              />
            )}
          </div>
          <p className="text-muted-foreground font-mono text-xs">
            Showing {entries.length}{' '}
            {entries.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-xs"
          >
            {error}
          </div>
        )}

        {entries.length === 0 ? (
          <div className="border-border bg-card rounded-md border px-4 py-10 text-center">
            <p className="text-muted-foreground text-sm">
              No audit events match the current filter.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop dense table */}
            <div className="border-border bg-card hidden overflow-x-auto rounded-md border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[175px]">Time</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    {!hideDocumentColumn && <TableHead>Document</TableHead>}
                    <TableHead>Target user</TableHead>
                    <TableHead>Outcome</TableHead>
                    <TableHead>IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry) => (
                    <TableRow key={entry.seq}>
                      <TableCell>
                        <TimestampCell
                          occurredAt={entry.occurredAt}
                          mounted={mounted}
                        />
                      </TableCell>
                      <TableCell className="max-w-[190px] truncate">
                        <ActorLabel entry={entry} />
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className="font-mono text-[11px] font-normal"
                        >
                          {entry.action}
                        </Badge>
                      </TableCell>
                      {!hideDocumentColumn && (
                        <TableCell className="max-w-[180px] truncate">
                          <DocumentCell entry={entry} />
                        </TableCell>
                      )}
                      <TableCell className="max-w-[170px] truncate">
                        <TargetUserCell entry={entry} />
                      </TableCell>
                      <TableCell>
                        <OutcomeBadge outcome={entry.outcome} />
                      </TableCell>
                      <TableCell className="text-muted-foreground font-mono text-xs whitespace-nowrap">
                        {entry.ip ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile stacked rows (360px safe) */}
            <div className="space-y-3 md:hidden">
              {entries.map((entry) => (
                <div
                  key={entry.seq}
                  className="border-border bg-card space-y-2 rounded-md border p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      variant="secondary"
                      className="font-mono text-[11px] font-normal"
                    >
                      {entry.action}
                    </Badge>
                    <OutcomeBadge outcome={entry.outcome} />
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Time</span>
                      <TimestampCell
                        occurredAt={entry.occurredAt}
                        mounted={mounted}
                      />
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-muted-foreground shrink-0">
                        Actor
                      </span>
                      <ActorLabel entry={entry} />
                    </div>
                    {!hideDocumentColumn && entry.documentId && (
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-muted-foreground shrink-0">
                          Document
                        </span>
                        <DocumentCell entry={entry} />
                      </div>
                    )}
                    {entry.targetUserId && (
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-muted-foreground shrink-0">
                          Target
                        </span>
                        <TargetUserCell entry={entry} />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">IP</span>
                      <span className="text-muted-foreground font-mono text-xs">
                        {entry.ip ?? '—'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-muted-foreground text-xs">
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
                <Loader2
                  className="mr-2 size-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              Load more
            </Button>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
