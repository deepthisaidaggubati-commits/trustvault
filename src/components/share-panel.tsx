'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  Download,
  Eye,
  Loader2,
  Lock,
  LockOpen,
  UserPlus,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SegmentedControl } from '@/components/ds/segmented-control';

export type ShareListItem = {
  granteeId: string;
  email: string;
  permission: 'view' | 'download';
};

const SHARE_ERRORS: Record<string, string> = {
  user_not_found: 'No account exists with that email address.',
  invalid_grantee: 'You cannot share a document with its owner or yourself.',
  forbidden: 'Only the owner or an admin can manage sharing.',
  invalid_input: 'Enter a valid email address and permission level.',
};

export function SharePanel({
  documentId,
  initialShares,
}: {
  documentId: string;
  initialShares: ShareListItem[];
}) {
  const router = useRouter();
  const [shares, setShares] = useState<ShareListItem[]>(initialShares);
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<'view' | 'download'>('view');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleShareSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed, permission }),
      });

      if (!res.ok) {
        let code = '';
        try {
          code = ((await res.json()) as { error?: string }).error ?? '';
        } catch {
          code = '';
        }
        const message = SHARE_ERRORS[code] ?? 'Unable to update share.';
        setError(message);
        toast.error(message);
        return;
      }

      const data = (await res.json()) as { share: ShareListItem };
      setShares((prev) => {
        const exists = prev.some((s) => s.granteeId === data.share.granteeId);
        if (exists) {
          return prev.map((s) =>
            s.granteeId === data.share.granteeId ? data.share : s,
          );
        }
        return [data.share, ...prev];
      });
      setEmail('');
      toast.success(
        res.status === 201
          ? `Shared with ${data.share.email}.`
          : `Updated ${data.share.email}.`,
      );
      router.refresh();
    } catch {
      const message = 'Network error while sharing document.';
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePermissionChange(
    item: ShareListItem,
    nextPermission: 'view' | 'download',
  ) {
    if (nextPermission === item.permission) return;
    setBusyId(item.granteeId);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: item.email, permission: nextPermission }),
      });
      if (!res.ok) {
        toast.error('Unable to change permission.');
        return;
      }
      const data = (await res.json()) as { share: ShareListItem };
      setShares((prev) =>
        prev.map((s) => (s.granteeId === item.granteeId ? data.share : s)),
      );
      toast.success(`Updated ${item.email} to ${nextPermission}.`);
      router.refresh();
    } catch {
      toast.error('Network error while updating permission.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevoke(item: ShareListItem) {
    setBusyId(item.granteeId);
    try {
      const res = await fetch(
        `/api/documents/${documentId}/shares/${item.granteeId}`,
        {
          method: 'DELETE',
        },
      );
      if (!res.ok) {
        toast.error('Unable to revoke access.');
        return;
      }
      setShares((prev) => prev.filter((s) => s.granteeId !== item.granteeId));
      toast.success(`Revoked access for ${item.email}.`);
      router.refresh();
    } catch {
      toast.error('Network error while revoking access.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleShareSubmit} className="space-y-3" noValidate>
        {error && (
          <div
            id="share-error"
            role="alert"
            className="animate-shake border-danger/30 bg-danger/10 text-danger rounded-md border px-3 py-2 text-sm"
          >
            {error}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="share-email">User email</Label>
          <Input
            id="share-email"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="colleague@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            maxLength={254}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'share-error' : 'share-hint'}
          />
          <p id="share-hint" className="text-ink-muted text-xs">
            They need a TrustVault account with this exact email.
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-ink text-sm font-medium" id="share-perm-label">
            Permission
          </span>
          <SegmentedControl
            ariaLabel="Share permission"
            value={permission}
            onValueChange={setPermission}
            disabled={submitting}
            options={[
              { value: 'view', label: 'View', icon: Eye },
              { value: 'download', label: 'View & download', icon: Download },
            ]}
          />
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="size-4" aria-hidden="true" />
          )}
          Share
        </Button>
      </form>

      <section aria-labelledby="recipients-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={
                shares.length === 0
                  ? 'border-line bg-surface-2 text-ink-muted inline-flex size-6 items-center justify-center rounded-full border'
                  : 'border-brand/30 bg-brand/12 text-brand inline-flex size-6 items-center justify-center rounded-full border'
              }
              aria-hidden="true"
            >
              {shares.length === 0 ? (
                <Lock className="size-3.5" />
              ) : (
                <LockOpen className="size-3.5 animate-pop" />
              )}
            </span>
            <h3 id="recipients-heading" className="text-ink text-sm font-medium">
              People with access
            </h3>
          </div>
          <span className="text-ink-muted text-xs">
            {shares.length > 0
              ? `${shares.length} active · instant revoke`
              : 'Revoking takes effect immediately.'}
          </span>
        </div>
        {shares.length === 0 ? (
          <div className="animate-enter border-line bg-surface-2/40 text-ink-muted flex items-center gap-2.5 rounded-lg border border-dashed px-3.5 py-3.5 text-sm">
            <Lock className="size-4 shrink-0" aria-hidden="true" />
            <span>Private — not shared with anyone.</span>
          </div>
        ) : (
          <ul className="stagger-list surface-card border-line bg-surface divide-line divide-y overflow-hidden rounded-lg border">
            {shares.map((item) => {
              const isBusy = busyId === item.granteeId;
              return (
                <li
                  key={item.granteeId}
                  className="animate-enter hover:bg-surface-2/60 space-y-2.5 p-3 transition-colors duration-(--duration-fast)"
                >
                  <div className="flex min-w-0 items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={
                          item.permission === 'download'
                            ? 'bg-brand/12 border-brand/30 text-brand flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold'
                            : 'bg-surface-2 border-line text-ink flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold'
                        }
                        aria-hidden="true"
                      >
                        {item.email.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="text-ink min-w-0 truncate text-sm">
                        {item.email}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={item.permission}
                      onValueChange={(v) =>
                        void handlePermissionChange(
                          item,
                          v as 'view' | 'download',
                        )
                      }
                      disabled={isBusy}
                    >
                      <SelectTrigger
                        size="sm"
                        aria-label={`Permission for ${item.email}`}
                        className="flex-1"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="view">View only</SelectItem>
                        <SelectItem value="download">
                          View &amp; download
                        </SelectItem>
                      </SelectContent>
                    </Select>

                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-danger hover:text-danger"
                          disabled={isBusy}
                        >
                          {isBusy ? (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <UserX className="size-3.5" aria-hidden="true" />
                          )}
                          Revoke
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>
                            Revoke access for {item.email}?
                          </AlertDialogTitle>
                          <AlertDialogDescription>
                            Revoking takes effect immediately. Their next view
                            or download request will be refused.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => void handleRevoke(item)}
                            className="bg-danger text-destructive-foreground hover:bg-danger/90"
                          >
                            Revoke
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
