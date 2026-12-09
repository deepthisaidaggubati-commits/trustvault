'use client';

import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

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
      <div className="border-line bg-surface-2 flex min-h-80 flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
        <span className="border-line bg-surface text-ink-muted flex size-11 items-center justify-center rounded-full border">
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
          className="border-danger/30 bg-danger/8 text-danger rounded-md border px-4 py-3 text-sm"
        >
          Unable to load image preview.
        </div>
      );
    }
    return (
      <div className="border-line bg-surface-2 relative flex min-h-80 items-center justify-center overflow-hidden rounded-lg border p-4 sm:p-6">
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
              : 'max-h-[70dvh] w-auto rounded-sm object-contain'
          }
        />
      </div>
    );
  }

  if (mimeType === 'application/pdf') {
    return (
      <iframe
        src={viewUrl}
        title={filename}
        className="border-line bg-surface h-[70dvh] min-h-96 w-full rounded-lg border"
      />
    );
  }

  if (mimeType === 'text/plain') {
    if (textState.error) {
      return (
        <div
          role="alert"
          className="border-danger/30 bg-danger/8 text-danger rounded-md border px-4 py-3 text-sm"
        >
          {textState.error}
        </div>
      );
    }
    if (textState.content === null) {
      return <Skeleton className="h-80 w-full rounded-lg" />;
    }
    return (
      <pre className="border-line bg-surface text-ink max-h-[70dvh] overflow-auto rounded-lg border p-5 font-mono text-[0.8125rem] leading-relaxed break-words whitespace-pre-wrap">
        {textState.content}
      </pre>
    );
  }

  return null;
}
