import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Trash2,
  X,
  File as FileIcon,
  Loader2,
} from 'lucide-react';
import { Attachment, LIMITS, UploadProgressItem } from '../types';
import {
  formatBytes,
  formatDate,
  isPreviewableMime,
} from '../utils/validation';
import {
  StorageBackendStatus,
  checkStorageBackendStatus,
  fetchAttachmentBlob,
  getCachedStorageBackendStatus,
} from '../services/storageService';
import { MediaUploadControls } from './MediaUploadControls';
import { UploadProgressList } from './UploadProgressList';

const MAX_INLINE_TEXT_PREVIEW_BYTES = 2 * 1024 * 1024; // 2 MB

interface AttachmentsSectionProps {
  ownerId: string;
  attachments: Attachment[];
  uploadProgress?: UploadProgressItem[];
  readOnly?: boolean;
  onUploadFiles?: (files: File[]) => Promise<void>;
  onDeleteAttachment?: (attachment: Attachment) => Promise<void>;
  onPauseUpload?: (fileKey: string) => void;
  onResumeUpload?: (fileKey: string) => void;
  onCancelUpload?: (fileKey: string) => void;
  onRetryUpload?: (fileKey: string) => void;
  onDismissUpload?: (fileKey: string) => void;
  onError: (msg: string) => void;
}

export const AttachmentsSection: React.FC<AttachmentsSectionProps> = ({
  ownerId,
  attachments,
  uploadProgress = [],
  readOnly = false,
  onUploadFiles,
  onDeleteAttachment,
  onPauseUpload,
  onResumeUpload,
  onCancelUpload,
  onRetryUpload,
  onDismissUpload,
  onError,
}) => {
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<StorageBackendStatus | null>(
    () => getCachedStorageBackendStatus()
  );
  const [previewData, setPreviewData] = useState<{
    attachment: Attachment;
    kind: 'image' | 'pdf' | 'text';
    url?: string;
    isObjectUrl?: boolean;
    textContent?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void checkStorageBackendStatus().then((status) => {
      if (active) setBackendStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0 || !onUploadFiles) return;
    setUploading(true);
    try {
      await onUploadFiles(files);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (attachment: Attachment) => {
    setBusyId(attachment.id);
    try {
      const { blob, directUrl } = await fetchAttachmentBlob(ownerId, attachment);
      if (directUrl) {
        const link = document.createElement('a');
        link.href = directUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = attachment.fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
      }
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = attachment.fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to download file.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async (attachment: Attachment) => {
    const kind = isPreviewableMime(attachment.mimeType, attachment.fileName);
    if (!kind || (kind === 'text' && attachment.fileSize > MAX_INLINE_TEXT_PREVIEW_BYTES)) {
      await handleDownload(attachment);
      return;
    }
    setBusyId(attachment.id);
    try {
      const { blob, directUrl } = await fetchAttachmentBlob(ownerId, attachment);
      if (directUrl) {
        if (kind === 'text') {
          const resp = await fetch(directUrl);
          const textContent = await resp.text();
          setPreviewData({ attachment, kind, textContent });
        } else {
          setPreviewData({
            attachment,
            kind,
            url: directUrl,
            isObjectUrl: false,
          });
        }
        return;
      }
      if (blob) {
        if (kind === 'text') {
          const textContent = await blob.text();
          setPreviewData({ attachment, kind, textContent });
        } else {
          const url = URL.createObjectURL(blob);
          setPreviewData({ attachment, kind, url, isObjectUrl: true });
        }
      }
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Failed to load attachment preview.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const closePreview = () => {
    if (previewData?.url && previewData.isObjectUrl) {
      URL.revokeObjectURL(previewData.url);
    }
    setPreviewData(null);
  };

  const renderFileIcon = (mimeType: string, fileName: string) => {
    const lower = mimeType.toLowerCase();
    const nameLower = fileName.toLowerCase();
    if (lower.startsWith('image/')) {
      return <ImageIcon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
    }
    if (
      lower.includes('pdf') ||
      lower.includes('word') ||
      nameLower.endsWith('.doc') ||
      nameLower.endsWith('.docx') ||
      nameLower.endsWith('.md') ||
      nameLower.endsWith('.txt')
    ) {
      return <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
    }
    return <FileIcon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Attachments ({attachments.length})
          </h3>
        </div>

        {!readOnly && onUploadFiles && (
          <MediaUploadControls
            busy={uploading}
            onFilesSelected={handleFilesSelected}
          />
        )}
      </div>

      {/* Live Upload Progress List */}
      <UploadProgressList
        items={uploadProgress}
        onPause={onPauseUpload}
        onResume={onResumeUpload}
        onCancel={onCancelUpload}
        onRetry={onRetryUpload}
        onDismiss={onDismissUpload}
        className="mb-3"
      />

      {attachments.length === 0 ? (
        <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4 py-6 text-center bg-slate-50/50 dark:bg-slate-800/60">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No documents attached yet. Supports ZIP archives, source code, PDF, Office docs, images, videos, JSON, CSV, and Markdown.
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {backendStatus && !backendStatus.bucketProvisioned
              ? `Active limit: ${LIMITS.FIRESTORE_STORAGE_MAX_LABEL} per file via Cloud Firestore storage. Enable Firebase Cloud Storage on Blaze for files up to ${LIMITS.MAX_FILE_SIZE_LABEL}.`
              : `Maximum file size: ${backendStatus?.maxUploadLabel ?? LIMITS.FIRESTORE_STORAGE_MAX_LABEL} per file (${LIMITS.MAX_FILE_SIZE_LABEL} with Firebase Cloud Storage provisioned).`}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900">
          {attachments.map((att) => {
            const isBusy = busyId === att.id;
            const previewKind = isPreviewableMime(att.mimeType, att.fileName);
            return (
              <li
                key={att.id}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {renderFileIcon(att.mimeType, att.fileName)}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {att.fileName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatBytes(att.fileSize)} · Added {formatDate(att.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {previewKind && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handlePreview(att)}
                      title="Preview file"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden sm:inline">Preview</span>
                    </button>
                  )}

                  {att.downloadUrl && (
                    <a
                      href={att.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open file URL in new tab"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Open</span>
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDownload(att)}
                    title="Download file"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Download</span>
                  </button>

                  {!readOnly && onDeleteAttachment && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDeleteAttachment(att)}
                      title="Delete attachment"
                      aria-label={`Delete ${att.fileName}`}
                      className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {previewData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {previewData.attachment.fileName}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatBytes(previewData.attachment.fileSize)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewData.attachment)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-800 p-4 flex items-center justify-center">
              {previewData.kind === 'image' && previewData.url && (
                <img
                  src={previewData.url}
                  alt={previewData.attachment.fileName}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[72vh] object-contain rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              )}
              {previewData.kind === 'pdf' && previewData.url && (
                <iframe
                  src={previewData.url}
                  title={previewData.attachment.fileName}
                  className="w-full h-[72vh] rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              )}
              {previewData.kind === 'text' && (
                <pre className="w-full h-[72vh] overflow-auto p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {previewData.textContent}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
