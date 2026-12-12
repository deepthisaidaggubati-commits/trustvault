'use client';

import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CircleAlert, FileUp, Loader2, Lock, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FileTypeIcon } from '@/components/ds/file-type-icon';
import { cn } from '@/lib/utils';

const MAX_BYTES = 4 * 1024 * 1024;

const UPLOAD_ERROR_MESSAGES: Record<string, string> = {
  payload_too_large: 'File exceeds the 4 MB maximum upload size.',
  unsupported_media_type:
    'Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, GIF, and UTF-8 TXT, MD, or CSV.',
  empty_file: 'The selected file is empty.',
  unauthenticated: 'Your session expired. Please log in again.',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UploadDialog({
  triggerLabel = 'Upload document',
}: {
  triggerLabel?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function selectFile(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size === 0) {
      setError('The selected file is empty.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(
        `File is too large (${formatBytes(file.size)}). Maximum size is 4 MB.`,
      );
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    selectFile(e.target.files?.[0] ?? null);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    selectFile(e.dataTransfer.files?.[0] ?? null);
  }

  async function handleUpload() {
    if (!selectedFile || uploading) return;
    setError(null);
    setUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const status = await new Promise<{
        ok: boolean;
        status: number;
        body: string;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/documents');
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          resolve({
            ok: xhr.status >= 200 && xhr.status < 300,
            status: xhr.status,
            body: xhr.responseText,
          });
        };
        xhr.onerror = () => reject(new Error('network_error'));
        xhr.send(formData);
      });

      if (!status.ok) {
        let code = '';
        try {
          const parsed = JSON.parse(status.body) as { error?: string };
          code = parsed.error ?? '';
        } catch {
          code = '';
        }
        const message =
          UPLOAD_ERROR_MESSAGES[code] ??
          'Upload failed. Please check the file and try again.';
        setError(message);
        toast.error(message);
        return;
      }

      toast.success('Document uploaded.');
      setSelectedFile(null);
      setProgress(null);
      setOpen(false);
      router.refresh();
    } catch {
      const message = 'Network error while uploading. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (uploading) return;
        setOpen(next);
        if (!next) {
          setError(null);
          setSelectedFile(null);
          setProgress(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Upload aria-hidden="true" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload a document</DialogTitle>
          <DialogDescription>
            Only you can see it until you share it. The server encrypts it
            before storing it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <div
              role="alert"
              className="animate-shake border-danger/30 bg-danger/10 text-danger flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm"
            >
              <CircleAlert
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={cn(
              'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center transition-[border-color,background-color,box-shadow] duration-(--duration-base)',
              dragging
                ? 'border-brand bg-brand/8 shadow-[0_0_30px_-10px_var(--brand)]'
                : 'border-line-strong bg-surface-2/80 hover:border-ink-muted/80',
            )}
          >
            {selectedFile ? (
              <div className="animate-enter border-line bg-surface flex w-full items-center gap-3 rounded-lg border p-3 text-left shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
                <FileTypeIcon mimeType={selectedFile.type} />
                <div className="min-w-0 flex-1">
                  <p className="text-ink truncate text-sm font-medium">
                    {selectedFile.name}
                  </p>
                  <p className="text-ink-muted mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-xs">
                    <span>{formatBytes(selectedFile.size)}</span>
                    <span
                      className="text-brand inline-flex items-center gap-1 font-sans text-[11px]"
                      title="Encrypted with AES-256-GCM by the server before saving"
                    >
                      <Lock className="size-3" aria-hidden="true" />
                      AES-256-GCM at rest
                    </span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => {
                    selectFile(null);
                    if (inputRef.current) inputRef.current.value = '';
                  }}
                  disabled={uploading}
                  aria-label="Remove selected file"
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <>
                <span
                  className={cn(
                    'flex size-11 items-center justify-center rounded-full border transition-[transform,border-color,background-color,color,box-shadow] duration-(--duration-base)',
                    dragging
                      ? 'border-brand/60 bg-brand/15 text-brand scale-110 shadow-[0_0_20px_-4px_var(--brand)]'
                      : 'border-line bg-surface text-ink-muted',
                  )}
                >
                  <FileUp className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="text-ink text-sm font-medium">
                    {dragging
                      ? 'Release to select file'
                      : 'Drop a file here, or choose one'}
                  </p>
                  <p className="text-ink-muted text-xs">
                    Up to 4 MB · PDF, PNG, JPEG, WEBP, GIF, TXT, MD, CSV
                  </p>
                </div>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              aria-label="Choose document file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv"
              className="sr-only"
              onChange={handleFileChange}
              disabled={uploading}
            />
            {!selectedFile && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                Choose file
              </Button>
            )}
          </div>

          {uploading && progress !== null && (
            <div
              className="animate-enter border-line bg-surface-2/80 space-y-2 rounded-lg border p-3"
              aria-live="polite"
            >
              <div className="text-ink-muted flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <Lock
                    className={cn(
                      'text-brand size-3.5',
                      progress >= 100 && 'animate-pulse',
                    )}
                    aria-hidden="true"
                  />
                  {progress < 100 ? 'Uploading bytes…' : 'Encrypting and saving…'}
                </span>
                <span className="text-ink font-mono">{progress}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="bg-line h-2 w-full overflow-hidden rounded-full"
              >
                <div
                  className="progress-shimmer h-full rounded-full bg-linear-to-r from-[var(--brand)] to-[var(--rose)] transition-[width] duration-(--duration-base)"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
          >
            {uploading && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
