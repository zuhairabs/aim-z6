import { Download, ExternalLink, FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import type { StoredFileMeta } from '../../types';
import { formatFileSize } from '../../lib/utils';

interface PdfPreviewDialogProps {
  file: StoredFileMeta | null;
  title?: string;
  onClose: () => void;
}

export function PdfPreviewDialog({ file, title, onClose }: PdfPreviewDialogProps) {
  const isPdf =
    file?.contentType?.includes('pdf') || file?.url?.toLowerCase().includes('.pdf');
  const isImage =
    file?.contentType?.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(file?.url || '');

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="xl" className="h-[86svh]">
        <DialogHeader>
          <DialogTitle>{title || file?.name || 'Document Preview'}</DialogTitle>
          <DialogDescription>
            {file?.name}
            {file?.size ? ` · ${formatFileSize(file.size)}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden bg-[#FBF8F5] p-3">
          {file && isPdf ? (
            <iframe
              src={file.url}
              title={file.name}
              className="h-full w-full rounded-lg border border-[#D1C3B5] bg-white"
            />
          ) : file && isImage ? (
            <div className="flex h-full items-center justify-center overflow-auto">
              <img
                src={file.url}
                alt={file.name}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full rounded-lg border border-[#D1C3B5] object-contain"
              />
            </div>
          ) : file ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <FileText className="h-10 w-10 text-[#7E655D]" />
              <p className="text-sm text-[#6E655F]">
                Inline preview is unavailable for this file format.
              </p>
              <Button asChild>
                <a href={file.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  Open Document
                </a>
              </Button>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {file && (
            <>
              <Button variant="soft" asChild>
                <a href={file.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  Open in New Tab
                </a>
              </Button>
              <Button asChild>
                <a href={file.url} download={file.name} target="_blank" rel="noreferrer">
                  <Download className="h-4 w-4" />
                  Download
                </a>
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
