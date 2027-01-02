import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Download,
  Edit3,
  ExternalLink,
  FolderGit2,
  FolderOpen,
  Globe,
  HardDrive,
  LayoutDashboard,
  Library,
  Lightbulb,
  Link2,
  Loader2,
  PartyPopper,
  Settings,
  Target,
  Trash2,
} from 'lucide-react';
import {
  ActivityRecord,
  Attachment,
  Idea,
  LIMITS,
  Project,
  ProjectStatus,
  UploadProgressItem,
} from '../types';
import {
  PROJECT_STATUS_OPTIONS,
  STATUS_META,
  clampProgress,
  formatDateTime,
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
  getTimestampMs,
  isProjectOverdue,
} from '../utils/validation';
import { exportProjectPdf } from '../utils/exportUtils';
import {
  classifyResourceCategory,
  getProjectAccentCoverGradient,
} from '../utils/resourceOrganization';
import { fetchLatestProject } from '../services/projectService';
import { StatusIndicator } from './StatusIndicator';
import { AttachmentsSection } from './AttachmentsSection';
import { ConfirmDialog } from './ConfirmDialog';
import { RichNotesViewer } from './RichNotesEditor';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';
import { ProjectTaskChecklist } from './ProjectTaskChecklist';

type ProjectDetailTab =
  | 'overview'
  | 'resources'
  | 'documentation'
  | 'research'
  | 'activity'
  | 'settings';

interface ProjectDetailViewProps {
  ownerId: string;
  project: Project;
  sourceIdea?: Idea;
  attachments: Attachment[];
  activities?: ActivityRecord[];
  uploadProgress?: UploadProgressItem[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onStatusChange: (status: ProjectStatus) => Promise<void>;
  onProgressUpdate: (progress: {
    progressPercentage: number;
    currentMilestone: string;
    progressDescription: string;
  }) => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
  onDeleteAttachment: (attachment: Attachment) => Promise<void>;
  onPauseUpload?: (fileKey: string) => void;
  onResumeUpload?: (fileKey: string) => void;
  onCancelUpload?: (fileKey: string) => void;
  onRetryUpload?: (fileKey: string) => void;
  onDismissUpload?: (fileKey: string) => void;
  onOpenIdea: (ideaId: string) => void;
  onCelebrateMilestone?: () => void;
  onError: (msg: string) => void;
}

const TABS: { id: ProjectDetailTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'resources', label: 'Resources', icon: <FolderOpen className="w-3.5 h-3.5" /> },
  { id: 'documentation', label: 'Documentation', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'research', label: 'Research', icon: <Library className="w-3.5 h-3.5" /> },
  { id: 'activity', label: 'Activity', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-3.5 h-3.5" /> },
];

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  ownerId,
  project,
  sourceIdea,
  attachments,
  activities = [],
  uploadProgress = [],
  onBack,
  onEdit,
  onDelete,
  onStatusChange,
  onProgressUpdate,
  onUploadFiles,
  onDeleteAttachment,
  onPauseUpload,
  onResumeUpload,
  onCancelUpload,
  onRetryUpload,
  onDismissUpload,
  onOpenIdea,
  onCelebrateMilestone,
  onError,
}) => {
  const [activeTab, setActiveTab] = useState<ProjectDetailTab>('overview');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [celebrateNonce, setCelebrateNonce] = useState(0);

  const [editingProgress, setEditingProgress] = useState(false);
  const [progressDraft, setProgressDraft] = useState(
    clampProgress(project.progressPercentage)
  );
  const [milestoneDraft, setMilestoneDraft] = useState(
    project.currentMilestone ?? ''
  );
  const [progressDescDraft, setProgressDescDraft] = useState(
    project.progressDescription ?? ''
  );
  const [savingProgress, setSavingProgress] = useState(false);

  useEffect(() => {
    setActiveTab('overview');
  }, [project.id]);

  useEffect(() => {
    setProgressDraft(clampProgress(project.progressPercentage));
    setMilestoneDraft(project.currentMilestone ?? '');
    setProgressDescDraft(project.progressDescription ?? '');
  }, [
    project.id,
    project.progressPercentage,
    project.currentMilestone,
    project.progressDescription,
  ]);

  const docAttachments = useMemo(
    () =>
      attachments.filter((att) => {
        const cat = classifyResourceCategory(att);
        return cat === 'documentation' || cat === 'pdfs';
      }),
    [attachments]
  );

  const researchAttachments = useMemo(
    () =>
      attachments.filter((att) => {
        const cat = classifyResourceCategory(att);
        return cat === 'research' || cat === 'references' || cat === 'code';
      }),
    [attachments]
  );

  const sortedActivities = useMemo(
    () =>
      [...activities].sort(
        (a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt)
      ),
    [activities]
  );

  const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextStatus = e.target.value as ProjectStatus;
    setUpdatingStatus(true);
    try {
      await onStatusChange(nextStatus);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProgress(true);
    try {
      await onProgressUpdate({
        progressPercentage: clampProgress(progressDraft),
        currentMilestone: milestoneDraft,
        progressDescription: progressDescDraft,
      });
      setEditingProgress(false);
    } finally {
      setSavingProgress(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const latest = await fetchLatestProject(project.id);
      exportProjectPdf(latest ?? project, attachments);
    } catch {
      try {
        exportProjectPdf(project, attachments);
      } catch (err) {
        onError(
          err instanceof Error
            ? err.message
            : 'Unable to generate PDF report right now.'
        );
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  const displayProgress = getDisplayProgress(project);
  const coverStyle = getProjectAccentCoverGradient(project.id);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-slate-600 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6] transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {downloadingPdf ? 'Preparing PDF...' : 'Export PDF'}
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#051510] bg-[#00D995] rounded-xl hover:bg-[#1ceba8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-4 h-4" />
            Edit Project
          </button>
        </div>
      </div>

      {/* Hero Header Card */}
      <div className="dh-card rounded-2xl overflow-hidden">
        <div
          className={`relative px-5 sm:px-8 pt-6 pb-6 sm:pt-7 sm:pb-7 border-b border-[#DCE5DF] dark:border-white/[0.06] ${coverStyle}`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-25 bg-[radial-gradient(rgba(0,159,112,0.22)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.22)_1px,transparent_1px)] [background-size:20px_20px]"
          />
          <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusIndicator status={project.status} />
                <span className="text-[#718078] dark:text-white/40" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-[#526158] dark:text-white/80 font-mono tabular-nums">
                  Created {formatDateTime(project.createdAt)}
                </span>
                <span className="text-[#718078] dark:text-white/40 hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-[#526158] dark:text-white/80 font-mono tabular-nums">
                  Updated {formatDateTime(project.updatedAt)}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#17231D] dark:text-white tracking-tight break-words">
                {project.title}
              </h1>

              {project.sourceIdeaId && (
                <div>
                  {sourceIdea ? (
                    <button
                      type="button"
                      onClick={() => onOpenIdea(sourceIdea.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#007B56] dark:text-[#A4FFE0] hover:underline cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      Converted from idea: {sourceIdea.title}
                    </button>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 text-xs text-[#526158] dark:text-white/75">
                      <Lightbulb className="w-3.5 h-3.5" />
                      Converted from a saved idea
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="shrink-0 flex items-center gap-3 bg-white/85 dark:bg-black/25 backdrop-blur-md border border-[#DCE5DF] dark:border-white/15 rounded-2xl px-4 py-2.5 shadow-xs dark:shadow-none">
              <CircularMilestoneProgress
                progress={displayProgress}
                status={project.status}
                milestone={project.currentMilestone}
                celebrateNonce={celebrateNonce}
                size="md"
              />
              <div>
                <p className="text-lg font-bold font-mono tabular-nums text-[#17231D] dark:text-white leading-none">
                  {displayProgress}%
                </p>
                <p className="text-[11px] text-[#526158] dark:text-white/75 mt-1">
                  {attachments.length} {attachments.length === 1 ? 'resource' : 'resources'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 6-Tab Navigation Strip */}
        <div
          className="flex items-center gap-1 px-3 sm:px-6 border-b border-slate-200 dark:border-white/[0.07] bg-slate-50/70 dark:bg-[#101613] overflow-x-auto"
          role="tablist"
          aria-label="Project sections"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const badge =
              tab.id === 'resources'
                ? attachments.length
                : tab.id === 'activity'
                  ? sortedActivities.length
                  : undefined;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-1.5 px-3.5 py-3.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#00825A] dark:text-[#00D995] font-semibold'
                    : 'text-slate-600 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {badge !== undefined && badge > 0 && (
                  <span className="ml-0.5 text-[10px] font-mono tabular-nums opacity-75">
                    ({badge})
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#00D995]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Panels */}
        <div className="p-5 sm:p-8 space-y-6">
          {/* 1. OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              {/* Project Progress Tracker */}
              <section className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.07] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-[#00825A] dark:text-[#00D995] shrink-0" />
                      Project Progress Tracker
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-[#929E98] mt-0.5">
                      {project.currentMilestone || 'Milestone & completion tracking'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {displayProgress >= 100 && onCelebrateMilestone && (
                      <button
                        type="button"
                        onClick={() => {
                          setCelebrateNonce((n) => n + 1);
                          onCelebrateMilestone();
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 text-xs font-medium text-[#00734F] dark:text-[#00D995] bg-[#00D995]/10 border border-[#00D995]/25 rounded-lg hover:bg-[#00D995]/15 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <PartyPopper className="w-3.5 h-3.5 shrink-0" />
                        Celebrate
                      </button>
                    )}
                    {!editingProgress && project.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => setEditingProgress(true)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 text-xs font-semibold text-[#00734F] dark:text-[#00D995] bg-[#00D995]/10 border border-[#00D995]/25 rounded-lg hover:bg-[#00D995]/15 cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Update Progress
                      </button>
                    )}
                  </div>
                </div>

                <div className="h-2.5 w-full bg-slate-200 dark:bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    style={{ width: `${displayProgress}%` }}
                    className={`h-full transition-all duration-300 ${
                      project.status === 'dropped'
                        ? 'bg-slate-400'
                        : 'bg-gradient-to-r from-[#00BFA5] to-[#00D995]'
                    }`}
                  />
                </div>

                {!editingProgress ? (
                  <div className="space-y-1 text-xs text-slate-600 dark:text-[#929E98]">
                    {project.status === 'completed' && (
                      <p className="text-[#00825A] dark:text-[#00D995] font-medium">
                        Completed projects display 100% completion.
                      </p>
                    )}
                    {project.status !== 'completed' && displayProgress >= 100 && (
                      <p className="text-[#00825A] dark:text-[#00D995] font-medium">
                        100% milestone progress reached. Update status to Completed in Settings whenever ready.
                      </p>
                    )}
                    {project.status === 'dropped' && (
                      <p>
                        Dropped project retains its last recorded progress ({displayProgress}%).
                      </p>
                    )}
                    {project.progressDescription && (
                      <p className="leading-relaxed">{project.progressDescription}</p>
                    )}
                    {project.progressUpdatedAt && (
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-[#929E98]/70">
                        Progress updated {new Date(project.progressUpdatedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSaveProgress} className="pt-3 space-y-3 border-t border-slate-200 dark:border-white/[0.06]">
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        aria-label="Progress percentage slider"
                        min={0}
                        max={100}
                        step={1}
                        value={progressDraft}
                        onChange={(e) => setProgressDraft(Number(e.target.value))}
                        className="flex-1 accent-[#00D995] cursor-pointer"
                      />
                      <input
                        type="number"
                        aria-label="Progress percentage number"
                        min={0}
                        max={100}
                        value={progressDraft}
                        onChange={(e) => setProgressDraft(clampProgress(Number(e.target.value)))}
                        className="w-20 min-h-[40px] px-2 py-1 text-sm font-mono tabular-nums text-center text-[#17231D] dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-[#DCE5DF] dark:border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#526158] dark:text-[#A0ADA6] mb-1">
                          Current Milestone
                        </label>
                        <input
                          type="text"
                          value={milestoneDraft}
                          onChange={(e) => setMilestoneDraft(e.target.value)}
                          maxLength={LIMITS.MILESTONE_MAX}
                          placeholder="e.g., API integration finished"
                          className="w-full min-h-[42px] px-3 py-2 text-sm text-[#17231D] dark:text-[#F5F7F6] placeholder:text-[#718078] dark:placeholder:text-[#84928B] bg-white dark:bg-[#141D19] border border-[#DCE5DF] dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#526158] dark:text-[#A0ADA6] mb-1">
                          Progress Update Note
                        </label>
                        <input
                          type="text"
                          value={progressDescDraft}
                          onChange={(e) => setProgressDescDraft(e.target.value)}
                          maxLength={LIMITS.PROGRESS_DESC_MAX}
                          placeholder="Summary of current build state..."
                          className="w-full min-h-[42px] px-3 py-2 text-sm text-[#17231D] dark:text-[#F5F7F6] placeholder:text-[#718078] dark:placeholder:text-[#84928B] bg-white dark:bg-[#141D19] border border-[#DCE5DF] dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={savingProgress}
                        onClick={() => {
                          setProgressDraft(clampProgress(project.progressPercentage));
                          setMilestoneDraft(project.currentMilestone ?? '');
                          setProgressDescDraft(project.progressDescription ?? '');
                          setEditingProgress(false);
                        }}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#929E98] bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingProgress}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 text-xs font-bold text-[#051510] bg-[#00D995] rounded-xl hover:bg-[#1ceba8] cursor-pointer disabled:opacity-60"
                      >
                        {savingProgress ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Save Progress
                      </button>
                    </div>
                  </form>
                )}
              </section>

              {/* Schedule Dates */}
              {(project.startDate ||
                project.expectedCompletionDate ||
                project.actualCompletionDate) && (
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.07]">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-[#929E98] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Start Date
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] font-mono tabular-nums">
                      {project.startDate ? formatIsoDate(project.startDate) : 'Not set'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-[#929E98] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Expected Completion
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] font-mono tabular-nums">
                        {project.expectedCompletionDate
                          ? formatIsoDate(project.expectedCompletionDate)
                          : 'Not set'}
                      </p>
                      {project.expectedCompletionDate && isProjectOverdue(project) && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-500">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Overdue
                        </span>
                      )}
                      {project.expectedCompletionDate &&
                        !isProjectOverdue(project) &&
                        project.status !== 'completed' &&
                        project.status !== 'dropped' &&
                        (() => {
                          const diff = getDaysFromToday(project.expectedCompletionDate);
                          if (diff === 0) {
                            return (
                              <span className="text-xs font-semibold text-amber-500">
                                Due today
                              </span>
                            );
                          }
                          if (diff !== null && diff > 0 && diff <= 7) {
                            return (
                              <span className="text-xs font-medium text-amber-500 tabular-nums">
                                {diff}d left
                              </span>
                            );
                          }
                          return null;
                        })()}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-[#929E98] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Actual Completion
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] font-mono tabular-nums">
                      {project.actualCompletionDate
                        ? formatIsoDate(project.actualCompletionDate)
                        : 'Not set'}
                    </p>
                  </div>
                </section>
              )}

              {/* Problem Statement & Description */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 dark:bg-[#101613]/80 border border-slate-200/80 dark:border-white/[0.06]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] mb-2">
                    Problem Statement
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-[#929E98] leading-relaxed whitespace-pre-wrap break-words">
                    {project.problemStatement || 'No problem statement recorded.'}
                  </p>
                </section>

                <section className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 dark:bg-[#101613]/80 border border-slate-200/80 dark:border-white/[0.06]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] mb-2">
                    Project Description
                  </h2>
                  <p className="text-sm text-slate-700 dark:text-[#929E98] leading-relaxed whitespace-pre-wrap break-words">
                    {project.description || 'No description recorded.'}
                  </p>
                </section>
              </div>

              {/* Technologies Used */}
              {project.technologies.length > 0 && (
                <section className="pt-4 border-t border-[#DCE5DF] dark:border-white/[0.06]">
                  <h2 className="text-sm font-semibold text-[#17231D] dark:text-[#F5F7F6] mb-2">
                    Technology Stack
                  </h2>
                  <p className="text-sm font-mono text-[#526158] dark:text-[#00D995]/90 break-words">
                    {project.technologies.join(' · ')}
                  </p>
                </section>
              )}

              {/* Spring-Animated Task Checklist */}
              <ProjectTaskChecklist projectId={project.id} />
            </>
          )}

          {/* 2. RESOURCES */}
          {activeTab === 'resources' && (
            <div className="space-y-6">
              {(project.githubUrl || project.deploymentUrl || project.driveUrl) && (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    External Project Links
                  </h2>
                  <div className="flex flex-wrap gap-2.5">
                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#F5F7F6] bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:border-[#00D995]/40 hover:text-[#00825A] dark:hover:text-[#00D995] transition-colors"
                      >
                        <FolderGit2 className="w-4 h-4" />
                        GitHub Repository
                        <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                      </a>
                    )}
                    {project.deploymentUrl && (
                      <a
                        href={project.deploymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#F5F7F6] bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:border-[#00D995]/40 hover:text-[#00825A] dark:hover:text-[#00D995] transition-colors"
                      >
                        <Globe className="w-4 h-4" />
                        Live Deployment
                        <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                      </a>
                    )}
                    {project.driveUrl && (
                      <a
                        href={project.driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-[#F5F7F6] bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:border-[#00D995]/40 hover:text-[#00825A] dark:hover:text-[#00D995] transition-colors"
                      >
                        <HardDrive className="w-4 h-4" />
                        Google Drive
                        <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                      </a>
                    )}
                  </div>
                </section>
              )}

              <AttachmentsSection
                ownerId={ownerId}
                attachments={attachments}
                uploadProgress={uploadProgress}
                onUploadFiles={onUploadFiles}
                onDeleteAttachment={onDeleteAttachment}
                onPauseUpload={onPauseUpload}
                onResumeUpload={onResumeUpload}
                onCancelUpload={onCancelUpload}
                onRetryUpload={onRetryUpload}
                onDismissUpload={onDismissUpload}
                onError={onError}
              />
            </div>
          )}

          {/* 3. DOCUMENTATION */}
          {activeTab === 'documentation' && (
            <div className="space-y-6">
              {(project.workingFlow || project.implementationMethodology) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {project.workingFlow && (
                    <section className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] mb-2">
                        Working Flow
                      </h2>
                      <p className="text-sm text-slate-700 dark:text-[#929E98] leading-relaxed whitespace-pre-wrap break-words">
                        {project.workingFlow}
                      </p>
                    </section>
                  )}
                  {project.implementationMethodology && (
                    <section className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] mb-2">
                        Implementation Methodology
                      </h2>
                      <p className="text-sm text-slate-700 dark:text-[#929E98] leading-relaxed whitespace-pre-wrap break-words">
                        {project.implementationMethodology}
                      </p>
                    </section>
                  )}
                </div>
              )}

              {project.notes ? (
                <section className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    Technical Notes &amp; Specs
                  </h2>
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 dark:bg-[#101613]/80 border border-slate-200/80 dark:border-white/[0.06]">
                    <RichNotesViewer content={project.notes} />
                  </div>
                </section>
              ) : (
                !project.workingFlow &&
                !project.implementationMethodology && (
                  <p className="text-sm text-slate-500 dark:text-[#929E98]">
                    No written documentation yet. Edit this project to add working flow, methodology, or rich technical notes.
                  </p>
                )
              )}

              {docAttachments.length > 0 && (
                <section className="pt-4 border-t border-slate-200 dark:border-white/[0.06] space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    Documentation Files ({docAttachments.length})
                  </h2>
                  <AttachmentsSection
                    ownerId={ownerId}
                    attachments={docAttachments}
                    uploadProgress={uploadProgress}
                    onUploadFiles={onUploadFiles}
                    onDeleteAttachment={onDeleteAttachment}
                    onError={onError}
                  />
                </section>
              )}
            </div>
          )}

          {/* 4. RESEARCH */}
          {activeTab === 'research' && (
            <div className="space-y-6">
              {project.referenceUrls.length > 0 ? (
                <section className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    Reference Links ({project.referenceUrls.length})
                  </h2>
                  <ul className="space-y-2">
                    {project.referenceUrls.map((url, idx) => (
                      <li key={`${url}-${idx}`}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06] text-xs font-medium text-[#00825A] dark:text-[#00D995] hover:border-[#00D995]/40 transition-colors break-all"
                        >
                          <Link2 className="w-4 h-4 shrink-0" />
                          <span className="flex-1">{url}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <p className="text-sm text-slate-500 dark:text-[#929E98]">
                  No reference links attached yet. Edit this project to save research papers, benchmarks, or technical URLs.
                </p>
              )}

              {researchAttachments.length > 0 && (
                <section className="pt-4 border-t border-slate-200 dark:border-white/[0.06] space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    Research &amp; Code Attachments ({researchAttachments.length})
                  </h2>
                  <AttachmentsSection
                    ownerId={ownerId}
                    attachments={researchAttachments}
                    uploadProgress={uploadProgress}
                    onUploadFiles={onUploadFiles}
                    onDeleteAttachment={onDeleteAttachment}
                    onError={onError}
                  />
                </section>
              )}
            </div>
          )}

          {/* 5. ACTIVITY */}
          {activeTab === 'activity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
                  <p className="text-slate-500 dark:text-[#929E98]">Project Created</p>
                  <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#F5F7F6] mt-0.5">
                    {formatDateTime(project.createdAt)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
                  <p className="text-slate-500 dark:text-[#929E98]">Last Updated</p>
                  <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-[#F5F7F6] mt-0.5">
                    {formatDateTime(project.updatedAt)}
                  </p>
                </div>
              </div>

              {sortedActivities.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
                  <Activity className="w-6 h-6 text-slate-400 dark:text-[#929E98] mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-700 dark:text-[#F5F7F6]">
                    No logged activities yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#929E98] mt-1">
                    Activities linked to this project will appear chronologically here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/[0.06] rounded-2xl bg-slate-50/70 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
                  {sortedActivities.map((act) => (
                    <div key={act.id} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                          {act.title}
                        </p>
                        {act.description && (
                          <p className="text-xs text-slate-600 dark:text-[#929E98] mt-0.5">
                            {act.description}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#929E98] shrink-0">
                        {formatDateTime(act.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    Project Status
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#929E98] mt-0.5">
                    Move this project across Active, Completed, Pending, or Dropped states.
                  </p>
                </div>
                <select
                  aria-label="Project status"
                  disabled={updatingStatus}
                  value={project.status}
                  onChange={handleStatusChange}
                  className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D995]/40 cursor-pointer disabled:opacity-50"
                >
                  {PROJECT_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                    Edit Project Metadata
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#929E98] mt-0.5">
                    Update description, dates, links, working flow, technologies, and notes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onEdit}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-bold text-[#051510] bg-[#00D995] rounded-xl hover:bg-[#1ceba8] transition-colors cursor-pointer shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Details
                </button>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-red-500/[0.06] border border-red-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-red-600 dark:text-red-400">
                    Move to Recycle Bin
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-[#929E98] mt-0.5">
                    Soft-deletes this project. Attached files remain safe until permanently deleted from Trash.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 bg-white dark:bg-[#141D19] border border-red-500/30 rounded-xl hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Move to Trash
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Move project to Trash?"
        description={`"${project.title}" will be moved to the Recycle Bin. Uploaded attachment files remain preserved until you permanently delete the item from Trash.`}
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
