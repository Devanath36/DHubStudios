import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  HardDrive,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { StorageBackendStatus } from '../services/storageService';
import { LIMITS } from '../types';
import { formatBytes } from '../utils/validation';

interface StorageStatusPanelProps {
  status: StorageBackendStatus | null;
  usedBytes: number;
  fileCount?: number;
  checking?: boolean;
  onRefresh?: () => void;
  compact?: boolean;
}

export const StorageStatusPanel: React.FC<StorageStatusPanelProps> = ({
  status,
  usedBytes,
  fileCount,
  checking = false,
  onRefresh,
  compact = false,
}) => {
  const isConnected = Boolean(status?.bucketProvisioned);
  const isNotProvisioned = status?.connectionState === 'not_provisioned';
  const maxTotalBytes = LIMITS.MAX_TOTAL_STORAGE_BYTES;
  const usagePercent = Math.min(100, (usedBytes / maxTotalBytes) * 100);

  const badgeClasses = !status || checking
    ? 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-[#A0ADA6] border-slate-200 dark:border-white/[0.1]'
    : isConnected
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-[#00D995] border-emerald-500/25'
      : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30';

  const statusLabel = !status || checking
    ? 'Checking…'
    : isConnected
      ? 'Connected'
      : isNotProvisioned
        ? 'Not Provisioned (HTTP 404)'
        : status.connectionState === 'misconfigured'
          ? 'Configuration Incomplete'
          : status.connectionState === 'unreachable'
            ? 'Unreachable'
            : `Error${status.httpStatus ? ` (HTTP ${status.httpStatus})` : ''}`;

  const containerClasses = !status || checking
    ? 'border-slate-200 dark:border-white/[0.09] bg-white/80 dark:bg-[#0E1512]/80'
    : isConnected
      ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
      : 'border-amber-500/35 bg-amber-500/[0.06]';

  return (
    <div className={`dh-glass rounded-2xl border p-4 sm:p-5 space-y-3.5 ${containerClasses}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              isConnected
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-[#00D995]'
                : !status || checking
                  ? 'bg-slate-100 dark:bg-white/[0.06] border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-[#A0ADA6]'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400'
            }`}
          >
            {checking || !status ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isConnected ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : isNotProvisioned ? (
              <CloudOff className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                Firebase Storage Status
              </h2>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold font-mono ${badgeClasses}`}
              >
                {statusLabel}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A0ADA6] leading-relaxed">
              {status?.message ??
                'Verifying Firebase Storage bucket connectivity and upload availability…'}
            </p>
          </div>
        </div>

        {onRefresh && (
          <button
            type="button"
            disabled={checking}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-medium text-slate-700 dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.1] hover:border-[#009F70]/50 dark:hover:border-[#00D995]/40 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        )}
      </div>

      {/* Key Metrics Row: Connection, Upload Limit, Used Storage */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        <div className="rounded-xl bg-white/80 dark:bg-[#101613]/80 border border-slate-200/80 dark:border-white/[0.07] px-3 py-2.5">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500 dark:text-[#84928B]">
            Storage Bucket
          </p>
          <p className="mt-1 text-xs font-mono font-semibold text-slate-900 dark:text-[#F5F7F6] truncate">
            {status?.bucketName || 'Not configured'}
          </p>
          {status?.projectId && (
            <p className="mt-0.5 text-[10px] font-mono text-slate-500 dark:text-[#84928B] truncate">
              Project: {status.projectId}
            </p>
          )}
        </div>

        <div className="rounded-xl bg-white/80 dark:bg-[#101613]/80 border border-slate-200/80 dark:border-white/[0.07] px-3 py-2.5">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500 dark:text-[#84928B]">
            Actual Upload Limit
          </p>
          <p
            className={`mt-1 text-xs font-semibold ${
              isConnected
                ? 'text-emerald-700 dark:text-[#00D995]'
                : 'text-amber-800 dark:text-amber-300'
            }`}
          >
            {status
              ? status.effectiveUploadLimitLabel
              : 'Checking bucket…'}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500 dark:text-[#84928B]">
            Firestore stores metadata only
          </p>
        </div>

        <div className="rounded-xl bg-white/80 dark:bg-[#101613]/80 border border-slate-200/80 dark:border-white/[0.07] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-slate-500 dark:text-[#84928B]">
              Used Storage
            </p>
            <HardDrive className="w-3 h-3 text-[#00825A] dark:text-[#00D995]" />
          </div>
          <p className="mt-1 text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-[#F5F7F6]">
            {formatBytes(usedBytes)} / {LIMITS.MAX_TOTAL_STORAGE_LABEL}
            {typeof fileCount === 'number' && (
              <span className="font-sans font-normal text-slate-500 dark:text-[#84928B] ml-1.5">
                ({fileCount} {fileCount === 1 ? 'file' : 'files'})
              </span>
            )}
          </p>
          <div className="mt-1.5 h-1 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
            <div
              style={{ width: `${Math.max(usedBytes > 0 ? 2 : 0, usagePercent)}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#009F70] to-[#00D995]"
            />
          </div>
        </div>
      </div>

      {/* Exact Firebase Console Setup Steps when not provisioned */}
      {!compact && status && !isConnected && status.setupSteps.length > 0 && (
        <div className="rounded-xl bg-white/75 dark:bg-[#0A0F0D]/80 border border-amber-500/25 px-3.5 py-3 space-y-1.5">
          <p className="text-[11px] font-semibold text-slate-900 dark:text-amber-200">
            Required Firebase Console setup for {status.projectId}:
          </p>
          <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 dark:text-[#C5CFC9] leading-relaxed">
            {status.setupSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
