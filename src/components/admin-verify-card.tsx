'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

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
    <Card className="border-border shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold">
            Audit chain integrity
          </CardTitle>
          <CardDescription>
            Walks every row in <span className="font-mono">audit_log</span> and
            compares each SHA-256 link against{' '}
            <span className="font-mono">audit_chain_head</span>.
          </CardDescription>
        </div>
        <Button
          type="button"
          onClick={handleVerify}
          disabled={verifying}
          size="sm"
          className="gap-2"
        >
          {verifying ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="size-4" aria-hidden="true" />
          )}
          Verify integrity
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div
            role="alert"
            className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-xs"
          >
            {error}
          </div>
        )}

        <div className="border-border bg-muted/40 space-y-3 rounded-md border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {result.valid ? (
                <CheckCircle2
                  className="text-primary size-5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <XCircle
                  className="text-destructive size-5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="text-sm font-semibold">
                {result.valid ? 'Valid' : 'Chain tampered or incomplete'}
              </span>
              <Badge
                variant={result.valid ? 'outline' : 'destructive'}
                className={
                  result.valid
                    ? 'border-teal-600/30 bg-teal-500/10 text-teal-700 dark:border-teal-400/40 dark:text-teal-300'
                    : undefined
                }
              >
                {result.checked} {result.checked === 1 ? 'entry' : 'entries'}
              </Badge>
            </div>

            {!result.valid && result.firstInvalidSeq !== null && (
              <span className="text-destructive font-mono text-xs font-medium">
                First invalid seq: #{result.firstInvalidSeq}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-muted-foreground text-xs">Head SHA-256 hash</p>
            <p className="text-foreground bg-background border-border rounded border px-2.5 py-1.5 font-mono text-xs break-all">
              {result.headHash}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-muted-foreground text-xs">
            Record the head hash externally so even DB-owner history rewrites
            are detectable.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/audit">View all audit events</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
