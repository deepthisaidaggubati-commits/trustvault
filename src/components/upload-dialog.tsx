'use client';

import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { FileUp, Loader2, Upload } from 'lucide-react';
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

      toast.success('Document uploaded and encrypted.');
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
        <Button size="sm" className="gap-2">
          <Upload className="size-4" aria-hidden="true" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload confidential document</DialogTitle>
          <DialogDescription>
            Files stay private to you until shared. Encrypted at rest with
            AES-256-GCM.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm"
            >
              {error}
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
              'flex flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 py-8 text-center transition-colors',
              dragging
                ? 'border-primary bg-primary/5'
                : 'border-border bg-muted/30',
            )}
          >
            <FileUp
              className="text-muted-foreground size-6"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-foreground text-sm font-medium">
                {selectedFile
                  ? selectedFile.name
                  : 'Drop a file here or browse'}
              </p>
              <p className="text-muted-foreground text-xs">
                {selectedFile
                  ? formatBytes(selectedFile.size)
                  : 'Max 4 MB · PDF, PNG, JPEG, WEBP, GIF, TXT, MD, CSV'}
              </p>
            </div>
            <input
              ref={inputRef}
              type="file"
              aria-label="Choose document file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv"
              className="sr-only"
              onChange={handleFileChange}
              disabled={uploading}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              Choose file
            </Button>
          </div>

          {uploading && progress !== null && (
            <div className="space-y-1.5" aria-live="polite">
              <div className="text-muted-foreground flex justify-between font-mono text-xs">
                <span>Encrypting &amp; uploading</span>
                <span>{progress}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="bg-secondary h-1.5 w-full overflow-hidden rounded-full"
              >
                <div
                  className="bg-primary h-full transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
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
              <Loader2
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
