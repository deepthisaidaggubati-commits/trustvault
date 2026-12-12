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
    <div className="animate-enter space-y-6">
      {error && (
        <div
          role="alert"
          className="animate-shake border-danger/30 bg-danger/10 text-danger rounded-md border px-3 py-2 text-sm"
        >
          {error}
        </div>
      )}

      {/* Status is carried by icon + words, never colour alone. */}
      <section
        aria-labelledby="chain-status"
        className={cn(
          'surface-card bg-surface rounded-xl border p-6 transition-colors duration-(--duration-base) sm:p-8',
          verifying && 'scan-sweep',
          result.valid ? 'border-line' : 'border-danger/45',
        )}
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              className={cn(
                'flex size-12 shrink-0 items-center justify-center rounded-full border transition-shadow duration-(--duration-base)',
                verifying && 'animate-pulse',
                result.valid
                  ? 'border-success/35 bg-success/12 text-success shadow-[0_0_26px_-8px_var(--success)]'
                  : 'border-danger/35 bg-danger/12 text-danger shadow-[0_0_26px_-8px_var(--danger)]',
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
                {verifying
                  ? 'Recomputing SHA-256 chain links…'
                  : result.valid
                    ? `All ${result.checked} ${result.checked === 1 ? 'entry links' : 'entries link'} to the one before.`
                    : result.firstInvalidSeq !== null
                      ? `The first broken link is entry #${result.firstInvalidSeq}.`
                      : 'The stored head does not match the last entry.'}
              </p>
              {result.checked > 0 && (
                <div
                  className="flex items-center gap-1.5 pt-1"
                  aria-hidden="true"
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      <span
                        className={cn(
                          'size-2 rounded-full',
                          result.valid
                            ? 'bg-success animate-chain-pulse'
                            : idx === 3
                              ? 'bg-danger'
                              : 'bg-ink-muted/40',
                        )}
                        style={{ animationDelay: `${idx * 450}ms` }}
                      />
                      {idx < 3 && (
                        <span
                          className={cn(
                            'h-px w-4',
                            result.valid ? 'bg-success/50' : 'bg-danger/40',
                          )}
                        />
                      )}
                    </span>
                  ))}
                </div>
              )}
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

      <section className="surface-card border-line bg-surface overflow-hidden rounded-xl border">
        <div className="border-line bg-surface-2/60 flex items-center justify-between border-b px-6 py-3.5">
          <h2 className="text-ink text-sm font-medium">
            How verification works
          </h2>
          <span className="text-ink-muted font-mono text-[11px]">
            3-layer tamper resistance
          </span>
        </div>
        <ol className="divide-line grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
          <li className="space-y-1.5 p-6">
            <span className="text-brand font-mono text-xs font-semibold">
              01 · CANONICAL HASH
            </span>
            <p className="text-ink-muted text-sm leading-relaxed">
              Each entry in <code className="font-mono text-xs">audit_log</code>{' '}
              stores the SHA-256 of its own content plus the previous
              entry&rsquo;s hash.
            </p>
          </li>
          <li className="space-y-1.5 p-6">
            <span className="text-brand font-mono text-xs font-semibold">
              02 · SERIALIZED WALK
            </span>
            <p className="text-ink-muted text-sm leading-relaxed">
              Verification walks every entry in order and recomputes each hash
              across the entire sequence.
            </p>
          </li>
          <li className="space-y-1.5 p-6">
            <span className="text-brand font-mono text-xs font-semibold">
              03 · HEAD ANCHOR
            </span>
            <p className="text-ink-muted text-sm leading-relaxed">
              The last hash must match{' '}
              <code className="font-mono text-xs">audit_chain_head</code> so any
              gap or edit fails verification.
            </p>
          </li>
        </ol>
        <div className="border-line bg-surface-2/40 flex flex-col gap-3 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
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
