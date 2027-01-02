import React, { useEffect, useState } from 'react';
import {
  Info,
  Loader2,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  User as UserIcon,
  UserCog,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  NavSection,
  WorkspaceLandingSection,
  WorkspaceSettingsInput,
} from '../types';
import {
  DEFAULT_PERSONAL_WORKSPACE_NAME,
  PERSONAL_OWNER_ID,
  loadPersonalDisplayName,
  savePersonalDisplayName,
} from '../config/workspace';
import {
  DEFAULT_WORKSPACE_SETTINGS,
  loadPrimaryWorkspaceSettings,
  savePrimaryWorkspaceSettings,
} from '../services/workspaceSettingsService';
import { DHubLogo } from './DHubLogo';
import {
  DHUB_BRAND_CREDIT,
  DHUB_BRAND_NAME,
  DHUB_COPYRIGHT_TEXT,
  DHUB_INNOVATION_LINE,
  DHUB_TAGLINE,
} from './FooterCopyright';
import { PWAInstallButton } from './PWAInstallButton';
import { DevicePermissionsPanel } from './DevicePermissionsPanel';
import { ThemeToggle } from './ThemeToggle';
import {
  AudioFeedbackSettings,
  loadAudioFeedbackSettings,
  playFeedbackSound,
  saveAudioFeedbackSettings,
} from '../services/audioFeedbackService';
import {
  CLOCK_GLOW_PRESETS,
  ClockGlowSettings,
  DEFAULT_CLOCK_GLOW_SETTINGS,
  loadClockGlowSettings,
  saveClockGlowSettings,
} from '../services/clockAppearanceService';

export type SettingsSubTab = 'profile' | 'permissions' | 'about';

interface SettingsProfileViewProps {
  activeTab: SettingsSubTab;
  onSelectTab?: (
    tab: Extract<
      NavSection,
      'settings_profile' | 'settings_permissions' | 'settings_about'
    >
  ) => void;
  onDisplayNameChanged?: (name: string) => void;
  onWorkspaceNameChanged?: (name: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const SettingsProfileView: React.FC<SettingsProfileViewProps> = ({
  activeTab,
  onSelectTab,
  onDisplayNameChanged,
  onWorkspaceNameChanged,
  onSuccess,
  onError,
}) => {
  const [displayName, setDisplayName] = useState<string>(() =>
    loadPersonalDisplayName()
  );
  const [displayNameInput, setDisplayNameInput] = useState<string>(() =>
    loadPersonalDisplayName()
  );
  const [savingName, setSavingName] = useState(false);

  const [wsSettings, setWsSettings] = useState<WorkspaceSettingsInput>(
    DEFAULT_WORKSPACE_SETTINGS
  );
  const [loadingWorkspaceSettings, setLoadingWorkspaceSettings] =
    useState(false);
  const [savingWorkspaceSettings, setSavingWorkspaceSettings] = useState(false);

  const [audioSettings, setAudioSettings] = useState<AudioFeedbackSettings>(
    () => loadAudioFeedbackSettings()
  );

  const [clockGlow, setClockGlow] = useState<ClockGlowSettings>(() =>
    loadClockGlowSettings()
  );

  const handleToggleClockGlow = () => {
    setClockGlow((prev) =>
      saveClockGlowSettings({ ...prev, enabled: !prev.enabled })
    );
  };

  const handleClockGlowIntensityChange = (intensity: number) => {
    setClockGlow((prev) => saveClockGlowSettings({ ...prev, intensity }));
  };

  const handleClockGlowColorChange = (color: string) => {
    setClockGlow((prev) => saveClockGlowSettings({ ...prev, color }));
  };

  const handleResetClockGlow = () => {
    setClockGlow(saveClockGlowSettings(DEFAULT_CLOCK_GLOW_SETTINGS));
    onSuccess('Clock colon glow reset to default.');
  };

  const handleToggleAudio = () => {
    setAudioSettings((prev) => {
      const next = saveAudioFeedbackSettings({
        ...prev,
        enabled: !prev.enabled,
      });
      if (next.enabled) {
        playFeedbackSound('status_changed', next);
      }
      return next;
    });
  };

  const handleAudioVolumeChange = (volume: number) => {
    setAudioSettings((prev) =>
      saveAudioFeedbackSettings({ ...prev, volume })
    );
  };

  useEffect(() => {
    let active = true;
    setLoadingWorkspaceSettings(true);

    loadPrimaryWorkspaceSettings()
      .catch(() => null)
      .then((savedSettings) => {
        if (!active || !savedSettings) return;
        setWsSettings({
          workspaceName: savedSettings.workspaceName,
          defaultLandingSection: savedSettings.defaultLandingSection,
        });
      })
      .finally(() => {
        if (active) setLoadingWorkspaceSettings(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const initials = (displayName || 'D').trim().slice(0, 2).toUpperCase();

  const renderTabsHeader = () => {
    const tabs: Array<{
      key: SettingsSubTab;
      nav: Extract<
        NavSection,
        'settings_profile' | 'settings_permissions' | 'settings_about'
      >;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [
      {
        key: 'profile',
        nav: 'settings_profile',
        label: 'Profile & Workspace',
        icon: UserCog,
      },
      {
        key: 'permissions',
        nav: 'settings_permissions',
        label: 'Permissions',
        icon: Shield,
      },
      {
        key: 'about',
        nav: 'settings_about',
        label: 'About',
        icon: Info,
      },
    ];

    if (!onSelectTab) return null;

    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.nav)}
              className={`inline-flex items-center gap-2 px-3.5 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>
    );
  };

  if (activeTab === 'permissions') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Device Permissions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review and manage camera, photos, files, microphone, and location permissions for {DHUB_BRAND_NAME}.
          </p>
        </div>

        {renderTabsHeader()}

        <DevicePermissionsPanel
          onSuccess={onSuccess}
          onError={onError}
        />
      </div>
    );
  }

  if (activeTab === 'about') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            About {DHUB_BRAND_NAME}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Platform identity, engineering focus, and workspace capabilities.
          </p>
        </div>

        {renderTabsHeader()}

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 pb-6 border-b border-slate-200 dark:border-slate-800 text-center sm:text-left">
            <DHubLogo size="xl" />
            <div className="space-y-1.5 min-w-0">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {DHUB_BRAND_NAME}
              </h2>
              <p className="text-sm italic font-medium text-slate-600 dark:text-slate-400">
                {DHUB_BRAND_CREDIT}
              </p>
              <p className="text-sm font-semibold tracking-wide text-emerald-700 dark:text-emerald-300 pt-1">
                {DHUB_TAGLINE}
              </p>
              <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
                {DHUB_INNOVATION_LINE}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-800/90 space-y-1">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                Project &amp; Timeline Workspace
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Structure engineering builds with problem statements, abstracts, technology stacks, documents, and milestone timelines.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-800/90 space-y-1">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                Idea Incubation &amp; Workflow Board
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Capture early concepts, organize research references, and promote validated ideas directly into active projects.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-800/90 space-y-1">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                Timeline &amp; Calendar Planning
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Track project schedules, milestone progress, and upcoming deadlines across timeline and calendar views.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-800/90 space-y-1">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                Backup &amp; Standalone PWA
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Export or restore workspace records cleanly and install the platform as a standalone desktop or mobile application.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {DHUB_BRAND_NAME} · {DHUB_BRAND_CREDIT}
            </span>
            <span className="font-medium">{DHUB_COPYRIGHT_TEXT}</span>
          </div>
        </section>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const cleaned = savePersonalDisplayName(displayNameInput);
      setDisplayName(cleaned);
      setDisplayNameInput(cleaned);
      onDisplayNameChanged?.(cleaned);
      onSuccess('Personal display name updated on this device.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save display name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveWorkspaceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWorkspaceSettings(true);
    try {
      await savePrimaryWorkspaceSettings(PERSONAL_OWNER_ID, wsSettings);
      const nextTitle =
        wsSettings.workspaceName.trim() || DEFAULT_PERSONAL_WORKSPACE_NAME;
      onWorkspaceNameChanged?.(nextTitle);
      onSuccess('Workspace settings saved to Firestore.');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Unable to save workspace settings.'
      );
    } finally {
      setSavingWorkspaceSettings(false);
    }
  };

  // Default tab: Profile & Workspace Settings
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          Profile &amp; Workspace Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Personalize your local display name, workspace defaults, theme appearance, and audio feedback preferences.
        </p>
      </div>

      {renderTabsHeader()}

      {/* Personal Profile Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
            {initials}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
              {displayName || DEFAULT_PERSONAL_WORKSPACE_NAME}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 truncate">
              Direct-access personal workspace · No account sign-in required
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dhub-profile-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Display Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="dhub-profile-name"
                  type="text"
                  maxLength={80}
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder="Your display name"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Workspace Mode
              </label>
              <div className="min-h-[44px] px-3.5 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center truncate">
                Personal Workspace ({PERSONAL_OWNER_ID})
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingName}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {savingName && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Display Name
            </button>
          </div>
        </form>
      </section>

      {/* Workspace Settings (Firestore) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Workspace Configuration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Customize your workspace title and default landing view. Saved in Cloud Firestore.
            </p>
          </div>
          {loadingWorkspaceSettings && (
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0" />
          )}
        </div>

        <form onSubmit={handleSaveWorkspaceSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dhub-ws-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Workspace Display Title
              </label>
              <input
                id="dhub-ws-name"
                type="text"
                maxLength={80}
                value={wsSettings.workspaceName}
                onChange={(e) =>
                  setWsSettings((prev) => ({
                    ...prev,
                    workspaceName: e.target.value,
                  }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="dhub-ws-landing"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Default Workspace View
              </label>
              <select
                id="dhub-ws-landing"
                value={wsSettings.defaultLandingSection}
                onChange={(e) =>
                  setWsSettings((prev) => ({
                    ...prev,
                    defaultLandingSection: e.target
                      .value as WorkspaceLandingSection,
                  }))
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                <option value="dashboard">Overview Dashboard</option>
                <option value="projects_all">All Projects</option>
                <option value="ideas">Project Ideas</option>
                <option value="kanban">Workflow Board</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingWorkspaceSettings}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {savingWorkspaceSettings && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              Save Workspace Settings
            </button>
          </div>
        </form>
      </section>

      {/* Appearance */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choose between light and dark themes for your workspace.
            </p>
          </div>
          <ThemeToggle
            variant="segmented"
            onChange={(next) =>
              onSuccess(`Switched to ${next} theme.`)
            }
          />
        </div>

        {/* Digital Clock Colon Glow Pulse Customization */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#009F70] dark:text-[#00D995]" />
                Clock Colon Glow Pulse
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Toggle and customize the glowing pulse intensity and color on the dashboard digital clock colons.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={clockGlow.enabled}
              aria-label="Toggle digital clock colon glowing pulse"
              onClick={handleToggleClockGlow}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                clockGlow.enabled
                  ? 'bg-[#009F70] dark:bg-[#00D995] border-[#009F70] dark:border-[#00D995]'
                  : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  clockGlow.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            {/* Intensity Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="dhub-colon-glow-intensity"
                  className="font-medium text-slate-700 dark:text-slate-300"
                >
                  Glow Intensity
                </label>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {clockGlow.enabled ? `${clockGlow.intensity}%` : 'Off'}
                </span>
              </div>
              <input
                id="dhub-colon-glow-intensity"
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={!clockGlow.enabled}
                value={clockGlow.intensity}
                onChange={(e) => handleClockGlowIntensityChange(Number(e.target.value))}
                className="w-full accent-[#009F70] dark:accent-[#00D995] disabled:opacity-40 cursor-pointer"
              />
            </div>

            {/* Live Mini Clock Preview */}
            <div
              aria-label="Live preview of digital clock colon glow"
              className="flex items-center justify-center rounded-xl bg-[#F4F7F5] dark:bg-[#050807] border border-[#DCE5DF] dark:border-white/[0.08] px-4 py-2.5 select-none"
            >
              <span className="font-mono text-base font-bold tracking-[0.14em] text-[#17231D] dark:text-[#F5F7F6]">
                12
              </span>
              <span
                className="inline-flex flex-col items-center justify-center gap-1.5 mx-2.5"
                style={{ ['--dh-seg-t' as string]: '4.5px' }}
                aria-hidden="true"
              >
                <span className="dh-clock-colon-dot" />
                <span className="dh-clock-colon-dot" />
              </span>
              <span className="font-mono text-base font-bold tracking-[0.14em] text-[#17231D] dark:text-[#F5F7F6]">
                34
              </span>
              <span
                className="inline-flex flex-col items-center justify-center gap-1.5 mx-2.5"
                style={{ ['--dh-seg-t' as string]: '4.5px' }}
                aria-hidden="true"
              >
                <span className="dh-clock-colon-dot" />
                <span className="dh-clock-colon-dot" />
              </span>
              <span className="font-mono text-base font-bold tracking-[0.14em] text-[#17231D] dark:text-[#F5F7F6]">
                56
              </span>
            </div>
          </div>

          {/* Color Presets + Custom Picker + Reset */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300 mr-1">
                Glow Color
              </span>
              {CLOCK_GLOW_PRESETS.map((preset) => {
                const isActive = clockGlow.color.toUpperCase() === preset.hex.toUpperCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!clockGlow.enabled}
                    onClick={() => handleClockGlowColorChange(preset.hex)}
                    title={preset.label}
                    aria-label={`Set colon glow color to ${preset.label}`}
                    aria-pressed={isActive}
                    className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isActive
                        ? 'scale-110 border-slate-900 dark:border-white ring-2 ring-offset-2 ring-[#009F70]/40 dark:ring-[#00D995]/50 dark:ring-offset-slate-900'
                        : 'border-slate-300 dark:border-white/20 hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset.hex }}
                  />
                );
              })}

              <label
                htmlFor="dhub-colon-glow-color"
                className={`inline-flex items-center gap-1.5 ml-1 px-2.5 h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 ${
                  clockGlow.enabled ? 'cursor-pointer hover:border-[#009F70]/50' : 'opacity-40 cursor-not-allowed'
                }`}
              >
                <input
                  id="dhub-colon-glow-color"
                  type="color"
                  disabled={!clockGlow.enabled}
                  value={clockGlow.color}
                  onChange={(e) => handleClockGlowColorChange(e.target.value)}
                  className="w-4 h-4 rounded border-0 bg-transparent p-0 cursor-pointer disabled:cursor-not-allowed"
                />
                {clockGlow.color}
              </label>
            </div>

            <button
              type="button"
              onClick={handleResetClockGlow}
              className="inline-flex items-center gap-1.5 px-3 min-h-[32px] text-[11px] font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Default
            </button>
          </div>
        </div>
      </section>

      {/* Sound & Audio Feedback */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              {audioSettings.enabled ? (
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              )}
              Sound Effects &amp; Audio Feedback
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Play subtle synthesized audio cues for milestone completions, project actions, and 3D Studio exports.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={audioSettings.enabled}
            onClick={handleToggleAudio}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
              audioSettings.enabled
                ? 'bg-indigo-600 border-indigo-600'
                : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                audioSettings.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <label
                htmlFor="dhub-audio-volume"
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                Feedback Volume
              </label>
              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {Math.round(audioSettings.volume * 100)}%
              </span>
            </div>
            <input
              id="dhub-audio-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              disabled={!audioSettings.enabled}
              value={audioSettings.volume}
              onChange={(e) => handleAudioVolumeChange(Number(e.target.value))}
              className="w-full accent-indigo-600 disabled:opacity-40 cursor-pointer"
            />
          </div>
          <button
            type="button"
            disabled={!audioSettings.enabled}
            onClick={() => playFeedbackSound('milestone_complete', audioSettings)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Test Sound
          </button>
        </div>
      </section>

      {/* Install Application (PWA) */}
      <PWAInstallButton variant="settings" />
    </div>
  );
};
