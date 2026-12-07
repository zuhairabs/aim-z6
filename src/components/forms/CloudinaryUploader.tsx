import React, { useRef, useState } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Link2,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  uploadToCloudinary,
  createFileMetaFromUrl,
  isDirectUploadConfigured,
  CLOUDINARY_CLOUD_NAME,
  UPLOAD_CONSTRAINTS,
  type UploadFolder,
} from '../../services/storage/cloudinary';
import { formatFileSize } from '../../lib/utils';
import type { StoredFileMeta } from '../../types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Progress } from '../ui/primitives';

interface SingleFileUploaderProps {
  label: string;
  folder: UploadFolder;
  kind: 'image' | 'pdf' | 'document';
  value?: StoredFileMeta | null;
  onChange: (file: StoredFileMeta | null) => void;
  helperText?: string;
  disabled?: boolean;
}

export function CloudinarySingleUploader({
  label,
  folder,
  kind,
  value,
  onChange,
  helperText,
  disabled,
}: SingleFileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const directUploadEnabled = isDirectUploadConfigured();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showUrlInput, setShowUrlInput] = useState(!directUploadEnabled);
  const [urlValue, setUrlValue] = useState('');
  const [nameValue, setNameValue] = useState('');
  const constraints = UPLOAD_CONSTRAINTS[kind];

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setProgress(5);
    try {
      const uploaded = await uploadToCloudinary({
        file,
        folder,
        kind,
        onProgress: setProgress,
      });
      onChange(uploaded);
      toast.success(`Uploaded ${file.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleAttachUrl = () => {
    try {
      const meta = createFileMetaFromUrl(urlValue, nameValue, kind);
      onChange(meta);
      setUrlValue('');
      setNameValue('');
      toast.success('File link attached.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid file URL.');
    }
  };

  const handleRemove = () => {
    if (!value) return;
    onChange(null);
    toast.success('File removed.');
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#584640]">{label}</span>
        {directUploadEnabled ? (
          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="text-[11px] font-medium text-[#314F6A] hover:underline cursor-pointer"
          >
            {showUrlInput ? 'Upload file instead' : 'Paste URL instead'}
          </button>
        ) : (
          <span className="text-[11px] text-[#807873]">Cloudinary / HTTPS link</span>
        )}
      </div>

      {directUploadEnabled && (
        <input
          ref={inputRef}
          type="file"
          accept={constraints.accept.join(',')}
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled || uploading}
        />
      )}

      {value ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#D1C3B5] bg-[#FBF8F5] p-3">
          <div className="flex min-w-0 items-center gap-3">
            {kind === 'image' ? (
              <img
                src={value.url}
                alt={value.name}
                referrerPolicy="no-referrer"
                className="h-12 w-12 shrink-0 rounded-md border border-[#D1C3B5] object-cover bg-white"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#EEE5DA] text-[#314F6A]">
                <FileText className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#302A27]">{value.name}</p>
              <p className="truncate text-xs text-[#6E655F] tabular-nums">
                {value.size ? formatFileSize(value.size) : value.url}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={value.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#D1C3B5] bg-white text-[#584640] hover:bg-[#EEE5DA]"
              title="Open file"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {directUploadEnabled && !showUrlInput && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled || uploading}
                onClick={() => inputRef.current?.click()}
              >
                Replace
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disabled || uploading}
              onClick={handleRemove}
              title="Remove file"
              className="h-8 w-8 text-[#EE6166] hover:bg-red-50 hover:text-[#DC4F54]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : showUrlInput || !directUploadEnabled ? (
        <div className="space-y-2 rounded-lg border border-[#D1C3B5] bg-[#FBF8F5]/70 p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#807873]" />
              <Input
                type="url"
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                placeholder={`https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/...`}
                className="h-9 bg-white pl-9 text-xs"
                disabled={disabled}
              />
            </div>
            <Input
              type="text"
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              placeholder="Label (optional)"
              className="h-9 bg-white text-xs sm:w-40"
              disabled={disabled}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0"
              disabled={disabled || !urlValue.trim()}
              onClick={handleAttachUrl}
            >
              Attach
            </Button>
          </div>
          {helperText && <p className="text-[11px] text-[#807873]">{helperText}</p>}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#D1C3B5] bg-[#FBF8F5]/70 px-4 py-5 text-center transition-colors hover:border-[#577A98] hover:bg-[#EEE5DA]/40 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#314F6A]" />
          ) : kind === 'image' ? (
            <ImageIcon className="h-5 w-5 text-[#7E655D]" />
          ) : (
            <Upload className="h-5 w-5 text-[#7E655D]" />
          )}
          <span className="text-xs font-medium text-[#302A27]">
            {uploading
              ? `Uploading to Cloudinary… ${progress}%`
              : `Click to upload ${kind === 'pdf' ? 'PDF document' : kind === 'image' ? 'image' : 'file'}`}
          </span>
          {helperText && <span className="text-[11px] text-[#807873]">{helperText}</span>}
        </button>
      )}

      {uploading && <Progress value={progress} className="h-1.5" />}
    </div>
  );
}

interface MultiFileUploaderProps {
  label: string;
  folder: UploadFolder;
  value: StoredFileMeta[];
  onChange: (files: StoredFileMeta[]) => void;
  maxFiles?: number;
  disabled?: boolean;
}

export function CloudinaryMultiUploader({
  label,
  folder,
  value,
  onChange,
  maxFiles = 5,
  disabled,
}: MultiFileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const directUploadEnabled = isDirectUploadConfigured();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [urlValue, setUrlValue] = useState('');
  const [nameValue, setNameValue] = useState('');
  const constraints = UPLOAD_CONSTRAINTS.document;

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const remaining = maxFiles - value.length;
    if (remaining <= 0) {
      toast.error(`Maximum of ${maxFiles} attachments reached.`);
      return;
    }

    const batch = files.slice(0, remaining);
    setUploading(true);
    const added: StoredFileMeta[] = [];
    try {
      for (let i = 0; i < batch.length; i++) {
        setProgress(Math.round((i / batch.length) * 100));
        const uploaded = await uploadToCloudinary({
          file: batch[i],
          folder,
          kind: 'document',
          onProgress: (pct) => {
            setProgress(Math.round(((i + pct / 100) / batch.length) * 100));
          },
        });
        added.push(uploaded);
      }
      onChange([...value, ...added]);
      toast.success(`Uploaded ${added.length} file${added.length > 1 ? 's' : ''}.`);
    } catch (err) {
      if (added.length) onChange([...value, ...added]);
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleAddUrl = () => {
    if (value.length >= maxFiles) {
      toast.error(`Maximum of ${maxFiles} attachments reached.`);
      return;
    }
    try {
      const meta = createFileMetaFromUrl(urlValue, nameValue, 'document');
      onChange([...value, meta]);
      setUrlValue('');
      setNameValue('');
      toast.success('Attachment link added.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid file URL.');
    }
  };

  const handleRemove = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#584640]">
          {label} ({value.length}/{maxFiles})
        </span>
        <span className="text-[11px] text-[#807873]">
          {directUploadEnabled ? constraints.label : 'Cloudinary / HTTPS links'}
        </span>
      </div>

      {directUploadEnabled && (
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={constraints.accept.join(',')}
          onChange={handleSelect}
          className="hidden"
          disabled={disabled || uploading}
        />
      )}

      {value.length > 0 && (
        <ul className="divide-y divide-[#E8E0D8] rounded-lg border border-[#D1C3B5] bg-white">
          {value.map((file, idx) => (
            <li
              key={`${file.url}-${idx}`}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="h-4 w-4 shrink-0 text-[#314F6A]" />
                <a
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-xs font-medium text-[#302A27] hover:text-[#314F6A] hover:underline"
                >
                  {file.name}
                </a>
                {file.size ? (
                  <span className="shrink-0 text-[11px] text-[#807873] tabular-nums">
                    {formatFileSize(file.size)}
                  </span>
                ) : null}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-[#EE6166] hover:bg-red-50"
                disabled={disabled || uploading}
                onClick={() => handleRemove(idx)}
                aria-label={`Remove ${file.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {value.length < maxFiles && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#807873]" />
            <Input
              type="url"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              placeholder={`https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/...`}
              className="h-9 bg-white pl-9 text-xs"
              disabled={disabled || uploading}
            />
          </div>
          <Input
            type="text"
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            placeholder="Label (optional)"
            className="h-9 bg-white text-xs sm:w-36"
            disabled={disabled || uploading}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            disabled={disabled || uploading || !urlValue.trim()}
            onClick={handleAddUrl}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Link
          </Button>
          {directUploadEnabled && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {progress}%
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                </>
              )}
            </Button>
          )}
        </div>
      )}
      {uploading && <Progress value={progress} className="h-1.5" />}
    </div>
  );
}
