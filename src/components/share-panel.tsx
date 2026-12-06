'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, UserPlus, UserX } from 'lucide-react';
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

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
    <Card className="border-border shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Sharing</CardTitle>
        <CardDescription>Revoking takes effect immediately.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleShareSubmit} className="space-y-3" noValidate>
          {error && (
            <div
              id="share-error"
              role="alert"
              className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-xs"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="share-email">User email</Label>
            <Input
              id="share-email"
              type="email"
              placeholder="colleague@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              maxLength={254}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'share-error' : undefined}
            />
          </div>

          <div className="flex gap-2">
            <Select
              value={permission}
              onValueChange={(v) => setPermission(v as 'view' | 'download')}
              disabled={submitting}
            >
              <SelectTrigger aria-label="Share permission" className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="view">View</SelectItem>
                <SelectItem value="download">Download</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="submit"
              size="sm"
              className="gap-1.5"
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="size-4" aria-hidden="true" />
              )}
              Share
            </Button>
          </div>
        </form>

        <Separator />

        <div className="space-y-2">
          <p className="text-muted-foreground text-xs font-medium">
            Active recipients
          </p>
          {shares.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              Private — not shared with anyone.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {shares.map((item) => {
                const isBusy = busyId === item.granteeId;
                return (
                  <li
                    key={item.granteeId}
                    className="border-border flex flex-col gap-2 rounded-md border p-2.5"
                  >
                    <span className="text-foreground truncate font-mono text-xs">
                      {item.email}
                    </span>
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
                          aria-label={`Permission for ${item.email}`}
                          className="h-8 flex-1 text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="view">View</SelectItem>
                          <SelectItem value="download">Download</SelectItem>
                        </SelectContent>
                      </Select>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive h-8 gap-1"
                            disabled={isBusy}
                          >
                            <UserX className="size-3.5" aria-hidden="true" />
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
                              className="bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600/40"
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
        </div>
      </CardContent>
    </Card>
  );
}
