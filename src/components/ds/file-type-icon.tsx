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
  return (
    <span
      className={cn(
        'border-line bg-surface-2 text-ink-muted inline-flex size-8 shrink-0 items-center justify-center rounded-sm border',
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="size-4" />
    </span>
  );
}
