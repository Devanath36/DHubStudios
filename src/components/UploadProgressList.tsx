import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { UploadProgressItem } from '../types';
import { formatBytes } from '../utils/validation';

interface UploadProgressListProps {
  items: UploadProgressItem[];
  onPause?: (fileKey: string) => void;
  onResume?: (fileKey: string) => void;
  onCancel?: (fileKey: string) => void;
  onRetry?: (fileKey: string) => void;
  onDismiss?: (fileKey: string) => void;
  className?: string;
}

const STATUS_LABEL: Record<UploadProgressItem['status'], string> = {
  queued: 'Queued',
  uploading: 'Uploading',
  paused: 'Paused',
  done: 'Completed',
  canceled: 'Canceled',
  error: 'Failed',
};

export const UploadProgressList: React.FC<UploadProgressListProps> = ({
  items,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onDismiss,
  className = '',
}) => {
  if (items.length === 0) return null;

  return (
    <div
      className={`space-y-2 ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-label="File upload progress"
    >
      {items.map((item) => {
        const totalBytes = item.totalBytes ?? 0;
        const transferredBytes =
          item.status === 'done'
            ? totalBytes
            : Math.min(item.bytesTransferred ?? 0, totalBytes || Infinity);
        const clampedPct = Math.max(0, Math.min(100, item.percent));
        const hasByteInfo = totalBytes > 0;

        const barColor =
          item.status === 'error'
            ? 'bg-red-500'
            : item.status === 'done'
              ? 'bg-emerald-600'
              : item.status === 'paused'
                ? 'bg-amber-500'
                : item.status === 'canceled'
                  ? 'bg-slate-400 dark:bg-slate-500'
                  : 'bg-indigo-600';

        const statusTextColor =
          item.status === 'error'
            ? 'text-red-600 dark:text-red-400'
            : item.status === 'done'
              ? 'text-emerald-700 dark:text-emerald-400'
              : item.status === 'paused'
                ? 'text-amber-700 dark:text-amber-400'
                : item.status === 'canceled'
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-indigo-700 dark:text-indigo-400';

        return (
          <div
            key={item.fileKey}
            className="border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  {item.status === 'done' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  {item.status === 'error' && (
                    <AlertCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                  )}
                  {item.status === 'queued' && (
                    <Clock className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                  )}
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.fileName}
                  </span>
                </div>

                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  {item.extension && <span>{item.extension}</span>}
                  {item.extension && <span aria-hidden="true">·</span>}
                  {hasByteInfo && (
                    <>
                      <span>
                        {formatBytes(transferredBytes)} / {formatBytes(totalBytes)}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className={`font-sans font-medium ${statusTextColor}`}>
                    {STATUS_LABEL[item.status]}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 mr-1">
                  {item.status === 'done' ? '100%' : `${clampedPct}%`}
                </span>

                {item.status === 'uploading' && onPause && (
                  <button
                    type="button"
                    onClick={() => onPause(item.fileKey)}
                    title="Pause upload"
                    aria-label={`Pause upload for ${item.fileName}`}
                    className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 rounded transition-colors cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                  </button>
                )}

                {item.status === 'paused' && onResume && (
                  <button
                    type="button"
                    onClick={() => onResume(item.fileKey)}
                    title="Resume upload"
                    aria-label={`Resume upload for ${item.fileName}`}
                    className="p-1 text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                )}

                {(item.status === 'queued' ||
                  item.status === 'uploading' ||
                  item.status === 'paused') &&
                  onCancel && (
                    <button
                      type="button"
                      onClick={() => onCancel(item.fileKey)}
                      title="Cancel upload"
                      aria-label={`Cancel upload for ${item.fileName}`}
                      className="p-1 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                {(item.status === 'error' || item.status === 'canceled') &&
                  onRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(item.fileKey)}
                      title="Retry upload"
                      aria-label={`Retry upload for ${item.fileName}`}
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retry
                    </button>
                  )}

                {(item.status === 'done' ||
                  item.status === 'error' ||
                  item.status === 'canceled') &&
                  onDismiss && (
                    <button
                      type="button"
                      onClick={() => onDismiss(item.fileKey)}
                      title="Dismiss"
                      aria-label={`Dismiss ${item.fileName}`}
                      className="p-1 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 rounded transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
              </div>
            </div>

            <div className="mt-2 h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                style={{ width: `${item.status === 'done' ? 100 : clampedPct}%` }}
                className={`h-full transition-all duration-150 ${barColor}`}
              />
            </div>

            {item.error && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 break-words">
                {item.error}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};
