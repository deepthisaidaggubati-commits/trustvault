'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CopyButton } from '@/components/ds/copy-button';
import { cn } from '@/lib/utils';

export type ChainVerificationState = {
  valid: boolean;
  checked: number;
  firstInvalidSeq: number | null;
  headHash: string;
};

export function AdminVerifyCard({
  initialResult,
}: {
  initialResult: ChainVerificationState;
}) {
  const [result, setResult] = useState<ChainVerificationState>(initialResult);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleVerify() {
    setError(null);
    setVerifying(true);
    try {
      const res = await fetch('/api/admin/audit/verify', {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as ChainVerificationState;
      setResult(data);
      if (data.valid) {
        toast.success(`Chain verified across ${data.checked} entries.`);
      } else {
        toast.error(
          `Integrity failure detected at sequence #${data.firstInvalidSeq}.`,
        );
      }
    } catch {
      const msg = 'Unable to verify audit chain right now.';
      setError(msg);
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="border-danger/30 bg-danger/8 text-danger rounded-md border px-3 py-2 text-sm"
        >
          {error}
        </div>
      )}

      {/* Status is carried by icon + words, never colour alone. */}
      <section
        aria-labelledby="chain-status"
        className={cn(
          'bg-surface rounded-lg border p-6 sm:p-8',
          result.valid ? 'border-line' : 'border-danger/40',
        )}
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              className={cn(
                'flex size-12 shrink-0 items-center justify-center rounded-full border',
                result.valid
                  ? 'border-success/30 bg-success/10 text-success'
                  : 'border-danger/30 bg-danger/10 text-danger',
              )}
            >
              {result.valid ? (
                <ShieldCheck className="size-6" aria-hidden="true" />
              ) : (
                <ShieldAlert className="size-6" aria-hidden="true" />
              )}
            </span>
            <div className="space-y-1" aria-live="polite">
              {/* Section name kept stable: tests/security/g5-audit.spec.ts (T-G5) asserts it. */}
              <p className="text-ink-muted text-xs font-medium">
                Audit chain integrity
              </p>
              <h2
                id="chain-status"
                className="text-ink text-lg font-semibold tracking-[-0.01em]"
              >
                {result.valid
                  ? 'Audit chain is intact'
                  : 'Chain tampered or incomplete'}
              </h2>
              <p className="text-ink-muted text-sm">
                {result.valid
                  ? `All ${result.checked} ${result.checked === 1 ? 'entry links' : 'entries link'} to the one before.`
                  : result.firstInvalidSeq !== null
                    ? `The first broken link is entry #${result.firstInvalidSeq}.`
                    : 'The stored head does not match the last entry.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={handleVerify}
            disabled={verifying}
            className="shrink-0"
          >
            {verifying ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-4" aria-hidden="true" />
            )}
            Verify integrity
          </Button>
        </div>

        <dl className="border-line mt-6 grid gap-4 border-t pt-6 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <div>
            <dt className="text-ink-muted text-xs">Entries checked</dt>
            <dd className="text-ink mt-1 font-mono text-2xl font-semibold">
              {result.checked}
            </dd>
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-ink-muted text-xs">Head SHA-256 hash</dt>
              <CopyButton value={result.headHash} label="Copy hash" />
            </div>
            <dd className="border-line bg-surface-2 text-ink mt-1 rounded-md border px-3 py-2 font-mono text-xs break-all">
              {result.headHash}
            </dd>
          </div>
        </dl>
      </section>

      <section className="border-line bg-surface rounded-lg border p-6">
        <h2 className="text-ink text-sm font-medium">How verification works</h2>
        <ol className="text-ink-muted mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            Each entry in <code className="font-mono text-xs">audit_log</code>{' '}
            stores the SHA-256 of its own content plus the previous
            entry&rsquo;s hash.
          </li>
          <li>
            Verification walks every entry in order and recomputes each hash.
          </li>
          <li>
            The last hash must match{' '}
            <code className="font-mono text-xs">audit_chain_head</code>.
          </li>
        </ol>
        <div className="border-line mt-5 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-muted text-xs">
            Record the head hash somewhere else, so even a rewrite by the
            database owner would be detectable.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/audit" prefetch={false}>
              View all audit events
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
