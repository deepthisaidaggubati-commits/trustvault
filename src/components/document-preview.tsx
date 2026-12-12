'use client';

import { useEffect, useState } from 'react';
import { Eye, Lock, ShieldCheck } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

function PreviewHeader({
  mimeType,
  sandboxed,
}: {
  mimeType: string;
  sandboxed: boolean;
}) {
  return (
    <div className="border-line bg-surface-2/75 flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs">
      <span className="text-ink-muted inline-flex items-center gap-1.5">
        <Eye className="text-brand size-3.5" aria-hidden="true" />
        Inline preview
      </span>
      <span className="text-ink-muted inline-flex items-center gap-2 font-mono text-[11px]">
        <span>{mimeType}</span>
        <span aria-hidden="true">·</span>
        <span className="text-success inline-flex items-center gap-1.5 font-sans">
          <span
            className="bg-success text-success pulse-dot size-1.5 rounded-full"
            aria-hidden="true"
          />
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          {sandboxed ? 'CSP sandboxed' : 'Server-checked stream'}
        </span>
      </span>
    </div>
  );
}

export function DocumentPreview({
  documentId,
  filename,
  mimeType,
  canView,
}: {
  documentId: string;
  filename: string;
  mimeType: string;
  canView: boolean;
}) {
  const [textState, setTextState] = useState<{
    content: string | null;
    error: string | null;
  }>({ content: null, error: null });
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'error'>(
    'loading',
  );

  useEffect(() => {
    if (!canView || mimeType !== 'text/plain') return;
    let active = true;

    fetch(`/api/documents/${documentId}/view`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.text();
      })
      .then((txt) => {
        if (active) setTextState({ content: txt, error: null });
      })
      .catch(() => {
        if (active)
          setTextState({
            content: null,
            error: 'Unable to load text preview.',
          });
      });

    return () => {
      active = false;
    };
  }, [canView, documentId, mimeType]);

  if (!canView) {
    return (
      <div className="surface-card animate-enter border-line bg-surface-2/60 flex min-h-80 flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
        <span className="border-line bg-surface text-ink-muted flex size-12 items-center justify-center rounded-full border shadow-[0_0_24px_-10px_rgb(0_0_0/0.8)]">
          <Lock className="size-5" aria-hidden="true" />
        </span>
        <p className="text-ink text-sm font-medium">
          Content preview unavailable
        </p>
        <p className="text-ink-muted max-w-sm text-sm">
          You have metadata access only. Only the owner or authorized recipients
          can view content.
        </p>
      </div>
    );
  }

  const viewUrl = `/api/documents/${documentId}/view`;

  if (mimeType.startsWith('image/')) {
    if (imageState === 'error') {
      return (
        <div
          role="alert"
          className="animate-shake border-danger/30 bg-danger/10 text-danger rounded-lg border px-4 py-3 text-sm"
        >
          Unable to load image preview.
        </div>
      );
    }
    return (
      <div className="surface-card border-line bg-surface overflow-hidden rounded-xl border">
        <PreviewHeader mimeType={mimeType} sandboxed />
        <div className="bg-surface-2/40 relative flex min-h-80 items-center justify-center p-4 sm:p-6">
          {imageState === 'loading' && (
            <Skeleton className="h-64 w-full rounded-md" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={viewUrl}
            alt={filename}
            onLoad={() => setImageState('loaded')}
            onError={() => setImageState('error')}
            className={
              imageState === 'loading'
                ? 'sr-only'
                : 'animate-enter max-h-[70dvh] w-auto rounded-sm object-contain'
            }
          />
        </div>
      </div>
    );
  }

  if (mimeType === 'application/pdf') {
    return (
      <div className="surface-card border-line bg-surface overflow-hidden rounded-xl border">
        <PreviewHeader mimeType={mimeType} sandboxed={false} />
        <iframe
          src={viewUrl}
          title={filename}
          className="bg-surface h-[70dvh] min-h-96 w-full border-0"
        />
      </div>
    );
  }

  if (mimeType === 'text/plain') {
    if (textState.error) {
      return (
        <div
          role="alert"
          className="animate-shake border-danger/30 bg-danger/10 text-danger rounded-lg border px-4 py-3 text-sm"
        >
          {textState.error}
        </div>
      );
    }
    if (textState.content === null) {
      return <Skeleton className="h-80 w-full rounded-xl" />;
    }
    return (
      <div className="surface-card animate-enter border-line bg-surface overflow-hidden rounded-xl border">
        <PreviewHeader mimeType={mimeType} sandboxed />
        <pre className="text-ink max-h-[70dvh] overflow-auto p-5 font-mono text-[0.8125rem] leading-relaxed break-words whitespace-pre-wrap">
          {textState.content}
        </pre>
      </div>
    );
  }

  return null;
}
