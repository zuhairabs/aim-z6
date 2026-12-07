import type { StoredFileMeta } from '../../types';

export const CLOUDINARY_CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'y2yr9fqr').trim();
export const CLOUDINARY_UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'AIM Z6').trim();

export function isDirectUploadConfigured(): boolean {
  return Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET);
}

export type UploadFolder =
  | '/members'
  | '/syllabuses/covers'
  | '/syllabuses/pdfs'
  | '/syllabuses/attachments'
  | '/requests'
  | '/help';

export interface UploadConstraints {
  accept: string[];
  maxSizeMB: number;
  label: string;
}

export const UPLOAD_CONSTRAINTS: Record<'image' | 'pdf' | 'document', UploadConstraints> = {
  image: {
    accept: ['image/jpeg', 'image/png', 'image/webp'],
    maxSizeMB: 5,
    label: 'JPG, PNG, or WebP up to 5 MB',
  },
  pdf: {
    accept: ['application/pdf'],
    maxSizeMB: 20,
    label: 'PDF document up to 20 MB',
  },
  document: {
    accept: [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    maxSizeMB: 15,
    label: 'PDF, DOCX, JPG, PNG, or WebP up to 15 MB',
  },
};

export function validateFileForUpload(file: File, kind: 'image' | 'pdf' | 'document'): string | null {
  const rules = UPLOAD_CONSTRAINTS[kind];
  const maxBytes = rules.maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return `File exceeds ${rules.maxSizeMB} MB limit (${(file.size / 1024 / 1024).toFixed(1)} MB selected).`;
  }
  if (rules.accept.length > 0 && file.type && !rules.accept.includes(file.type)) {
    return `Unsupported file format (${file.type}). Allowed: ${rules.label}.`;
  }
  return null;
}

export function createFileMetaFromUrl(
  rawUrl: string,
  customName?: string,
  kind: 'image' | 'pdf' | 'document' = 'document',
): StoredFileMeta {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Please enter a valid full URL starting with https://');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only https:// or http:// file URLs are allowed.');
  }

  const pathSegment = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
  const fallbackName =
    kind === 'image' ? 'Cover image' : kind === 'pdf' ? 'Syllabus.pdf' : 'Attachment';
  const name = (customName || '').trim() || pathSegment || fallbackName;

  return {
    name,
    url: parsed.toString(),
    filePath: parsed.pathname,
    contentType:
      kind === 'pdf' || name.toLowerCase().endsWith('.pdf')
        ? 'application/pdf'
        : kind === 'image'
          ? 'image/jpeg'
          : 'application/octet-stream',
    uploadedAt: new Date().toISOString(),
  };
}

function getUploadUrl(): string {
  if (!isDirectUploadConfigured()) {
    throw new Error(
      'Direct upload requires VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET. Paste a file URL instead.',
    );
  }
  return `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/auto/upload`;
}

function uploadWithProgress(
  url: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
  abortSignal?: AbortSignal,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    if (abortSignal?.aborted) {
      reject(new Error('Upload cancelled.'));
      return;
    }
    abortSignal?.addEventListener('abort', abort, { once: true });
    xhr.open('POST', url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      abortSignal?.removeEventListener('abort', abort);
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        // Cloudinary should return JSON, but preserve a useful error if it does not.
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body);
      else reject(new Error(typeof body.error === 'object' && body.error && 'message' in body.error
        ? String((body.error as { message: unknown }).message)
        : `Cloudinary upload failed (HTTP ${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Network error during upload. Check your connection and try again.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.send(formData);
  });
}

export async function uploadToCloudinary(options: {
  file: File;
  folder: UploadFolder;
  kind: 'image' | 'pdf' | 'document';
  onProgress?: (percent: number) => void;
  abortSignal?: AbortSignal;
}): Promise<StoredFileMeta> {
  const { file, folder, kind, onProgress, abortSignal } = options;
  const validationError = validateFileForUpload(file, kind);
  if (validationError) throw new Error(validationError);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', folder.replace(/^\//, ''));

  const result = await uploadWithProgress(getUploadUrl(), formData, onProgress, abortSignal);
  const url = typeof result.secure_url === 'string' ? result.secure_url : '';
  if (!url) throw new Error('Upload completed without a valid file URL.');

  return {
    fileId: typeof result.public_id === 'string' ? result.public_id : undefined,
    name: file.name,
    url,
    filePath: typeof result.public_id === 'string' ? result.public_id : undefined,
    size: typeof result.bytes === 'number' ? result.bytes : file.size,
    contentType: file.type || 'application/octet-stream',
    uploadedAt: new Date().toISOString(),
  };
}

/** Asset deletion requires a signed server-side Cloudinary API request. */
export async function deleteFromCloudinary(_fileId?: string): Promise<void> {
  return;
}
