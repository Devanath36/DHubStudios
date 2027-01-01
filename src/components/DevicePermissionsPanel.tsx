import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  Lock,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Slash,
  XCircle,
} from 'lucide-react';
import {
  DevicePermissionDescriptor,
  DevicePermissionId,
  DevicePermissionStatus,
  PlatformEnvironmentInfo,
  getPermissionStatusLabel,
  getPlatformEnvironmentInfo,
  inspectAllDevicePermissions,
  markPermissionExplanationSeen,
  requestCameraPermissionOnly,
  requestMicrophonePermissionOnly,
} from '../services/devicePermissionsService';
import { PermissionPromptModal, getPermissionIcon } from './PermissionPromptModal';

interface DevicePermissionsPanelProps {
  onRequestNotifications: () => Promise<void>;
  onOpenNotificationsModal: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

function getStatusBadgeMeta(status: DevicePermissionStatus): {
  classes: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (status) {
    case 'granted':
      return {
        classes: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
        Icon: CheckCircle2,
      };
    case 'denied':
      return {
        classes: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/70',
        Icon: XCircle,
      };
    case 'restricted':
      return {
        classes: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800/70',
        Icon: Lock,
      };
    case 'unsupported':
      return {
        classes: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800',
        Icon: Slash,
      };
    case 'not_required':
      return {
        classes: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800',
        Icon: ShieldCheck,
      };
    case 'prompt':
    default:
      return {
        classes: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
        Icon: HelpCircle,
      };
  }
}

export const DevicePermissionsPanel: React.FC<DevicePermissionsPanelProps> = ({
  onRequestNotifications,
  onOpenNotificationsModal,
  onSuccess,
  onError,
}) => {
  const [env, setEnv] = useState<PlatformEnvironmentInfo>(() =>
    getPlatformEnvironmentInfo()
  );
  const [items, setItems] = useState<DevicePermissionDescriptor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<DevicePermissionId | null>(null);
  const [expandedGuides, setExpandedGuides] = useState<Set<DevicePermissionId>>(
    () => new Set()
  );
  const [promptItem, setPromptItem] =
    useState<DevicePermissionDescriptor | null>(null);
  const [promptMode, setPromptMode] = useState<'explain' | 'blocked'>('explain');
  const [promptError, setPromptError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const result = await inspectAllDevicePermissions();
      setEnv(result.environment);
      setItems(result.permissions);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Passive read-only inspection on mount — never triggers native permission prompts
    void refreshAll();
  }, [refreshAll]);

  const toggleGuide = (id: DevicePermissionId) => {
    setExpandedGuides((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const executeNativeRequest = async (id: DevicePermissionId) => {
    setBusyId(id);
    setPromptError(null);
    try {
      if (id === 'camera') {
        const res = await requestCameraPermissionOnly();
        await refreshAll();
        if (res.status === 'granted') {
          setPromptItem(null);
          onSuccess('Camera permission granted for D Hub Studios.');
        } else {
          setPromptError(
            res.errorMessage || 'Camera permission was not granted.'
          );
          setPromptMode('blocked');
          const refreshed = (await inspectAllDevicePermissions()).permissions;
          const updated = refreshed.find((p) => p.id === 'camera') ?? null;
          setPromptItem(updated);
        }
        return;
      }

      if (id === 'microphone') {
        const res = await requestMicrophonePermissionOnly();
        await refreshAll();
        if (res.status === 'granted') {
          setPromptItem(null);
          onSuccess('Microphone permission granted for D Hub Studios.');
        } else {
          setPromptError(
            res.errorMessage || 'Microphone permission was not granted.'
          );
          setPromptMode('blocked');
          const refreshed = (await inspectAllDevicePermissions()).permissions;
          const updated = refreshed.find((p) => p.id === 'microphone') ?? null;
          setPromptItem(updated);
        }
        return;
      }

      if (id === 'notifications') {
        await onRequestNotifications();
        await refreshAll();
        setPromptItem(null);
      }
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Unable to complete permission request.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleActionClick = (item: DevicePermissionDescriptor) => {
    setPromptError(null);
    setPromptItem(item);
    if (
      item.status === 'denied' ||
      item.status === 'restricted' ||
      item.status === 'unsupported'
    ) {
      setPromptMode('blocked');
    } else {
      setPromptMode('explain');
    }
  };

  const handleConfirmPrompt = async () => {
    if (!promptItem) return;
    markPermissionExplanationSeen(promptItem.id);
    await executeNativeRequest(promptItem.id);
  };

  const handleRetryPrompt = async () => {
    if (!promptItem) return;
    await executeNativeRequest(promptItem.id);
  };

  return (
    <div className="space-y-5">
      {/* Device & Browser Environment Banner */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/70 flex items-center justify-center shrink-0">
              <MonitorSmartphone className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Detected Device &amp; Browser Environment
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {env.osLabel} · {env.browserLabel} ·{' '}
                {env.isPWA ? 'Installed PWA' : 'Browser Session'} ·{' '}
                {env.isSecureContext ? 'HTTPS Secure' : 'Non-HTTPS Context'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshAll()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-xl transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh Status
          </button>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            D Hub Studios never requests device permissions automatically on startup and never accesses camera, microphone, photos, files, or location in the background. Permissions are requested only when you use the matching feature or press Request below.
          </p>
        </div>

        {env.isInIframe && (
          <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-100">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Running inside an embedded frame. If your host container blocks camera or microphone delegation, open D Hub Studios in its own tab or install the PWA to grant native permissions directly.
            </p>
          </div>
        )}
      </section>

      {/* Permission Cards */}
      {loading && items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" />
          <span>Inspecting browser and device permission states...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const PermIcon = getPermissionIcon(item.id);
            const badge = getStatusBadgeMeta(item.status);
            const StatusIcon = badge.Icon;
            const isExpanded = expandedGuides.has(item.id);
            const isBusy = busyId === item.id;

            return (
              <section
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 text-indigo-600 dark:text-indigo-400">
                      <PermIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.name}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${badge.classes}`}
                        >
                          <StatusIcon className="w-3 h-3 shrink-0" />
                          {getPermissionStatusLabel(item.status)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {item.statusDetail} · Feature: {item.featureArea}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.id === 'notifications' && item.status === 'granted' && (
                      <button
                        type="button"
                        onClick={onOpenNotificationsModal}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-xl cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        Alert Settings
                      </button>
                    )}

                    {item.canRequestInApp && item.status === 'prompt' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleActionClick(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-60 shadow-xs"
                      >
                        {isBusy && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        )}
                        Request Permission
                      </button>
                    )}

                    {(item.status === 'denied' ||
                      item.status === 'restricted') &&
                      item.canRetry && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleActionClick(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-xl cursor-pointer disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              isBusy ? 'animate-spin' : ''
                            }`}
                          />
                          Retry / How to Enable
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => toggleGuide(item.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1 px-3 min-h-[38px] text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-xl cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Guide' : 'Enable / Disable'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-0 sm:pl-13">
                  <p>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Why it is needed:{' '}
                    </span>
                    {item.whyNeeded}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">{item.privacyNote}</p>
                </div>

                {isExpanded && (
                  <div className="sm:ml-13 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        How to Enable ({env.osLabel} · {env.browserLabel})
                      </p>
                      <ul className="space-y-1 list-disc list-inside text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.howToEnable.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        How to Disable / Revoke
                      </p>
                      <ul className="space-y-1 list-disc list-inside text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.howToDisable.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ul>
                      {(item.id === 'camera' ||
                        item.id === 'microphone' ||
                        item.id === 'notifications') && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                          Web browsers do not allow websites to programmatically revoke granted permissions; revoke access directly in browser or OS site settings.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <PermissionPromptModal
        open={Boolean(promptItem)}
        descriptor={promptItem}
        mode={promptMode}
        busy={busyId !== null}
        errorMessage={promptError}
        confirmLabel={
          promptItem ? `Allow ${promptItem.name}` : 'Continue & Allow'
        }
        onConfirm={() => void handleConfirmPrompt()}
        onRetry={() => void handleRetryPrompt()}
        onClose={() => {
          setPromptItem(null);
          setPromptError(null);
        }}
      />
    </div>
  );
};
