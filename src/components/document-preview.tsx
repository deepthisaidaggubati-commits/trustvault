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
      <div className="border-border flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-16 text-center">
        <Lock className="text-muted-foreground size-6" aria-hidden="true" />
        <p className="text-foreground text-sm font-medium">
          Content preview unavailable
        </p>
        <p className="text-muted-foreground text-xs">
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
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          Unable to load image preview.
        </div>
      );
    }
    return (
      <div className="border-border bg-muted/20 relative flex min-h-48 items-center justify-center overflow-hidden rounded-md border p-4">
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
              : 'max-h-[600px] w-auto rounded object-contain'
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
        className="border-border bg-background h-[600px] w-full rounded-md border"
      />
    );
  }

  if (mimeType === 'text/plain') {
    if (textState.error) {
      return (
        <div
          role="alert"
          className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-4 py-3 text-sm"
        >
          {textState.error}
        </div>
      );
    }
    if (textState.content === null) {
      return <Skeleton className="h-64 w-full rounded-md" />;
    }
    return (
      <pre className="border-border bg-muted/30 text-foreground max-h-[600px] overflow-auto rounded-md border p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
        {textState.content}
      </pre>
    );
  }

  return null;
}
