import { FileImage, FileText, FileType2, File } from 'lucide-react';
import { cn } from '@/lib/utils';

export type FileKind = 'pdf' | 'image' | 'text' | 'other';

export function fileKind(mimeType: string): FileKind {
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType === 'text/plain') return 'text';
  return 'other';
}

export function fileKindLabel(mimeType: string): string {
  switch (fileKind(mimeType)) {
    case 'pdf':
      return 'PDF';
    case 'image':
      return mimeType.replace('image/', '').toUpperCase();
    case 'text':
      return 'Text';
    default:
      return 'File';
  }
}

export function FileTypeIcon({
  mimeType,
  className,
}: {
  mimeType: string;
  className?: string;
}) {
  const kind = fileKind(mimeType);
  const Icon =
    kind === 'pdf'
      ? FileType2
      : kind === 'image'
        ? FileImage
        : kind === 'text'
          ? FileText
          : File;
  const tone =
    kind === 'pdf'
      ? 'border-rose/25 bg-rose/8 text-rose'
      : kind === 'image'
        ? 'border-brand/25 bg-brand/10 text-brand'
        : kind === 'text'
          ? 'border-success/25 bg-success/10 text-success'
          : 'border-line bg-surface-2 text-ink-muted';
  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-sm border transition-transform duration-(--duration-fast) group-hover:scale-105',
        tone,
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="size-4" />
    </span>
  );
}
