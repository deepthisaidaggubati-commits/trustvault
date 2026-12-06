import Link from 'next/link';
import { FileText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { UploadDialog } from '@/components/upload-dialog';

export type DocumentListRow = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
  shareCount: number;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function shortType(mime: string): string {
  switch (mime) {
    case 'application/pdf':
      return 'PDF';
    case 'text/plain':
      return 'TEXT';
    default:
      return mime.replace('image/', '').toUpperCase();
  }
}

export function DocumentTable({ documents }: { documents: DocumentListRow[] }) {
  if (documents.length === 0) {
    return (
      <div className="border-border flex flex-col items-center justify-center gap-3 rounded-md border border-dashed px-6 py-16 text-center">
        <FileText className="text-muted-foreground size-8" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-foreground text-sm font-medium">
            No documents yet. Upload your first file.
          </p>
          <p className="text-muted-foreground text-xs">
            Only you can see this until you share it.
          </p>
        </div>
        <UploadDialog triggerLabel="Upload your first file" />
      </div>
    );
  }

  return (
    <>
      {/* Desktop / tablet table */}
      <div className="border-border hidden rounded-md border sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead className="text-right">Shared with</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => (
              <TableRow key={doc.id}>
                <TableCell className="max-w-[280px] truncate font-medium">
                  <Link
                    href={`/documents/${doc.id}`}
                    prefetch={false}
                    className="focus-visible:outline-ring underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {doc.filename}
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {shortType(doc.mimeType)}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">
                  {formatBytes(doc.sizeBytes)}
                </TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">
                  {doc.createdAt.toISOString().slice(0, 10)}
                </TableCell>
                <TableCell className="text-muted-foreground text-right font-mono text-xs">
                  {doc.shareCount}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile stacked rows (down to 360px) */}
      <div className="space-y-3 sm:hidden">
        {documents.map((doc) => (
          <Link
            key={doc.id}
            href={`/documents/${doc.id}`}
            prefetch={false}
            className="border-border hover:bg-muted/40 block rounded-md border p-4 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-foreground truncate text-sm font-medium">
                {doc.filename}
              </span>
              <Badge
                variant="outline"
                className="shrink-0 font-mono text-[11px]"
              >
                {shortType(doc.mimeType)}
              </Badge>
            </div>
            <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
              <span>{formatBytes(doc.sizeBytes)}</span>
              <span>{doc.createdAt.toISOString().slice(0, 10)}</span>
              <span>Shared: {doc.shareCount}</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
