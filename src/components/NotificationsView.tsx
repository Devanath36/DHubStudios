import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  CalendarClock,
  CheckCircle2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  DailySummaryDigest,
  DeadlineAlertItem,
  DeadlineWindowDays,
  NotificationFeedItem,
  NotificationSettings,
} from '../services/notificationService';
import {
  DevicePermissionDescriptor,
  hasSeenPermissionExplanation,
  inspectDevicePermission,
  markPermissionExplanationSeen,
} from '../services/devicePermissionsService';
import { formatIsoDate } from '../utils/validation';
import { PermissionPromptModal } from './PermissionPromptModal';

interface NotificationsViewProps {
  permission: NotificationPermission | 'unsupported';
  settings: NotificationSettings;
  deadlineAlerts: DeadlineAlertItem[];
  dailySummary: DailySummaryDigest;
  recentFeed: NotificationFeedItem[];
  enabling: boolean;
  onEnableNotifications: () => Promise<void>;
  onUpdateSettings: (patch: Partial<NotificationSettings>) => void;
  onSendDeadlineAlertNow: () => Promise<void>;
  onSendDailySummaryNow: () => Promise<void>;
  onOpenProject: (projectId: string) => void;
  onOpenCalendar: () => void;
  onOpenPermissionsSettings: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  permission,
  settings,
  deadlineAlerts,
  dailySummary,
  recentFeed,
  enabling,
  onEnableNotifications,
  onUpdateSettings,
  onSendDeadlineAlertNow,
  onSendDailySummaryNow,
  onOpenProject,
  onOpenCalendar,
  onOpenPermissionsSettings,
}) => {
  const [permPromptOpen, setPermPromptOpen] = useState(false);
  const [permPromptMode, setPermPromptMode] = useState<'explain' | 'blocked'>(
    'explain'
  );
  const [permDescriptor, setPermDescriptor] =
    useState<DevicePermissionDescriptor | null>(null);

  const isGranted = permission === 'granted';
  const isDenied = permission === 'denied';
  const isUnsupported = permission === 'unsupported';

  const handleRequestWithExplanation = async () => {
    const desc = await inspectDevicePermission('notifications');
    setPermDescriptor(desc);

    if (
      desc.status === 'denied' ||
      desc.status === 'restricted' ||
      desc.status === 'unsupported'
    ) {
      setPermPromptMode('blocked');
      setPermPromptOpen(true);
      return;
    }

    if (hasSeenPermissionExplanation('notifications')) {
      await onEnableNotifications();
      return;
    }

    setPermPromptMode('explain');
    setPermPromptOpen(true);
  };

  const handleConfirmPrompt = async () => {
    markPermissionExplanationSeen('notifications');
    setPermPromptOpen(false);
    await onEnableNotifications();
  };

  const handleRetryCheck = async () => {
    const desc = await inspectDevicePermission('notifications');
    setPermDescriptor(desc);
    if (desc.status === 'granted') {
      setPermPromptOpen(false);
      await onEnableNotifications();
    } else if (desc.status === 'prompt') {
      setPermPromptMode('explain');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Notifications &amp; Alerts
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Manage deadline reminders, daily activity summaries, and push notification delivery preferences.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPermissionsSettings}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          Device Permissions
        </button>
      </div>

      {/* Browser / OS Notification Status Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                isGranted
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/70'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {isGranted ? (
                <Bell className="w-5 h-5" />
              ) : (
                <BellOff className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isGranted
                  ? 'System Notifications Active'
                  : isDenied
                    ? 'Notifications Blocked by Browser'
                    : isUnsupported
                      ? 'Notifications Unsupported on This Browser'
                      : 'Notifications Not Yet Enabled'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isGranted
                  ? 'Deadline alerts and daily summaries can be dispatched cleanly.'
                  : isDenied
                    ? 'Update site notification permissions in your browser or OS settings to receive alerts.'
                    : 'Allow notifications to receive upcoming deadline alerts and daily workspace digests.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isGranted && (
              <button
                type="button"
                disabled={enabling}
                onClick={handleRequestWithExplanation}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                {enabling ? 'Enabling...' : isDenied ? 'How to Enable' : 'Enable Alerts'}
              </button>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 cursor-pointer">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Enable Deadline Reminders
            </span>
            <input
              type="checkbox"
              checked={settings.deadlinesEnabled}
              onChange={(e) =>
                onUpdateSettings({ deadlinesEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 cursor-pointer">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Daily Summary Digest
            </span>
            <input
              type="checkbox"
              checked={settings.dailySummaryEnabled}
              onChange={(e) =>
                onUpdateSettings({ dailySummaryEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
            />
          </label>

          <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Alert Lead Window
            </span>
            <select
              value={settings.deadlineWindowDays}
              onChange={(e) =>
                onUpdateSettings({
                  deadlineWindowDays: Number(e.target.value) as DeadlineWindowDays,
                })
              }
              className="text-xs font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-1"
            >
              <option value={0}>Due today</option>
              <option value={3}>3 days</option>
              <option value={7}>7 days</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => void onSendDeadlineAlertNow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-lg cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            Test Deadline Alert
          </button>
          <button
            type="button"
            onClick={() => void onSendDailySummaryNow()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-lg cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Test Daily Summary
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Deadline Alerts */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active Deadline Alerts ({deadlineAlerts.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Calendar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {deadlineAlerts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
              {settings.deadlineWindowDays === 0
                ? 'No deadlines due today or overdue.'
                : `No deadlines within the next ${settings.deadlineWindowDays} days.`}
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {deadlineAlerts.map((alert) => {
                const isOverdue = alert.kind === 'overdue';
                return (
                  <li key={alert.project.id}>
                    <button
                      type="button"
                      onClick={() => onOpenProject(alert.project.id)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {alert.project.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          Due {formatIsoDate(alert.project.expectedCompletionDate)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold font-mono tabular-nums shrink-0 ${
                          isOverdue
                            ? 'text-red-600 dark:text-red-400 inline-flex items-center gap-1'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {isOverdue && <AlertTriangle className="w-3.5 h-3.5" />}
                        {alert.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Daily Digest & Recent Feed */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Today&apos;s Summary &amp; Recent Dispatch Feed
            </h2>
          </div>
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {dailySummary.title}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{dailySummary.body}</p>
          </div>
          {recentFeed.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No local notifications dispatched during this session yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {recentFeed.map((item) => (
                <li key={item.id} className="px-5 py-3">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{item.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <PermissionPromptModal
        open={permPromptOpen}
        descriptor={permDescriptor}
        mode={permPromptMode}
        busy={enabling}
        onConfirm={handleConfirmPrompt}
        onRetry={handleRetryCheck}
        onClose={() => setPermPromptOpen(false)}
      />
    </div>
  );
};
