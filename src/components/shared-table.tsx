import Link from 'next/link';
import { Share2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { SharedDocumentSummary } from '@/server/services/documents';

export function SharedTable({
  documents,
}: {
  documents: SharedDocumentSummary[];
}) {
  if (documents.length === 0) {
    return (
      <div className="border-border flex flex-col items-center justify-center gap-3 rounded-md border border-dashed px-6 py-16 text-center">
        <Share2 className="text-muted-foreground size-8" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-foreground text-sm font-medium">
            No documents have been shared with you yet.
          </p>
          <p className="text-muted-foreground text-xs">
            Documents shared directly with your account will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="border-border hidden rounded-md border sm:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Your access</TableHead>
              <TableHead className="text-right">Shared on</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => (
              <TableRow key={doc.id}>
                <TableCell className="max-w-[260px] truncate font-medium">
                  <Link
                    href={`/documents/${doc.id}`}
                    prefetch={false}
                    className="focus-visible:outline-ring underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    {doc.filename}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground max-w-[220px] truncate font-mono text-xs">
                  {doc.ownerEmail}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      doc.permission === 'download' ? 'secondary' : 'outline'
                    }
                  >
                    {doc.permission === 'download' ? 'Download' : 'View'}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-right font-mono text-xs">
                  {doc.grantedAt.toISOString().slice(0, 10)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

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
                variant={
                  doc.permission === 'download' ? 'secondary' : 'outline'
                }
                className="shrink-0"
              >
                {doc.permission === 'download' ? 'Download' : 'View'}
              </Badge>
            </div>
            <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
              <span className="truncate">{doc.ownerEmail}</span>
              <span>{doc.grantedAt.toISOString().slice(0, 10)}</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
