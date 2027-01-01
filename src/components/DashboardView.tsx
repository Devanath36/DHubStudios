import React, { useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  Clock,
  Code2,
  Download,
  ExternalLink,
  Eye,
  File as FileIcon,
  FileText,
  Film,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Paperclip,
  Plus,
  Search,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  ActivityRecord,
  Attachment,
  NavSection,
  Project,
  ProjectStatus,
} from '../types';
import {
  STATUS_META,
  formatBytes,
  formatDate,
  getDisplayProgress,
  getTimestampMs,
  isPreviewableMime,
} from '../utils/validation';
import {
  RESOURCE_CATEGORY_LABELS,
  ResourceCategory,
  classifyResourceCategory,
} from '../utils/resourceOrganization';
import { fetchAttachmentBlob } from '../services/storageService';
import { StatusIndicator } from './StatusIndicator';
import { LiveClockWidget } from './LiveClockWidget';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';
import { CompletionTrendSparkline } from './CompletionTrendSparkline';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface DashboardViewProps {
  ownerId: string;
  projects: Project[];
  activities: ActivityRecord[];
  attachments: Attachment[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
  onAddProject: () => void;
  onAddIdea: () => void;
  onUploadResource: () => void;
  onOpenSearch: () => void;
  onError: (msg: string) => void;
}

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const DashboardView: React.FC<DashboardViewProps> = ({
  ownerId,
  projects,
  activities,
  attachments,
  loading,
  onNavigate,
  onSelectProject,
  onAddProject,
  onAddIdea,
  onUploadResource,
  onOpenSearch,
  onError,
}) => {
  const [busyResourceId, setBusyResourceId] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<{
    attachment: Attachment;
    kind: 'image' | 'pdf' | 'text';
    url?: string;
    isObjectUrl?: boolean;
    textContent?: string;
  } | null>(null);

  const counts = useMemo(() => {
    const totalProjects = projects.length;
    const active = projects.filter((p) => p.status === 'in_progress').length;
    const completed = projects.filter((p) => p.status === 'completed').length;
    const pending = projects.filter((p) => p.status === 'upcoming').length;
    const dropped = projects.filter((p) => p.status === 'dropped').length;
    const archived = projects.filter((p) => p.status === 'archived').length;
    const totalResources = attachments.length;
    const totalBytes = attachments.reduce((sum, a) => sum + (a.fileSize || 0), 0);
    const nonArchivedTotal = totalProjects - archived;
    const completionRate =
      nonArchivedTotal > 0 ? Math.round((completed / nonArchivedTotal) * 100) : 0;

    return {
      totalProjects,
      active,
      completed,
      pending,
      dropped,
      archived,
      totalResources,
      totalBytes,
      completionRate,
    };
  }, [projects, attachments]);

  const animTotal = useAnimatedNumber(loading ? 0 : counts.totalProjects, 600);
  const animActive = useAnimatedNumber(loading ? 0 : counts.active, 600);
  const animCompleted = useAnimatedNumber(loading ? 0 : counts.completed, 650);
  const animPending = useAnimatedNumber(loading ? 0 : counts.pending, 600);
  const animDropped = useAnimatedNumber(loading ? 0 : counts.dropped, 600);
  const animResources = useAnimatedNumber(loading ? 0 : counts.totalResources, 650);

  const resourceCountsByProject = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of attachments) {
      if (att.parentType === 'project') {
        map.set(att.parentId, (map.get(att.parentId) ?? 0) + 1);
      }
    }
    return map;
  }, [attachments]);

  const recentProjects = useMemo(
    () =>
      [...projects]
        .sort(
          (a, b) =>
            getTimestampMs(b.updatedAt ?? b.createdAt) -
            getTimestampMs(a.updatedAt ?? a.createdAt)
        )
        .slice(0, 6),
    [projects]
  );

  const recentResources = useMemo(
    () =>
      [...attachments]
        .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt))
        .slice(0, 6),
    [attachments]
  );

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const statusDistribution: {
    status: ProjectStatus;
    label: string;
    count: number;
    section: NavSection;
  }[] = [
    { status: 'in_progress', label: 'Active', count: counts.active, section: 'projects_in_progress' },
    { status: 'completed', label: 'Completed', count: counts.completed, section: 'projects_completed' },
    { status: 'upcoming', label: 'Pending', count: counts.pending, section: 'projects_upcoming' },
    { status: 'dropped', label: 'Dropped', count: counts.dropped, section: 'projects_dropped' },
    { status: 'archived', label: 'Archived', count: counts.archived, section: 'projects_archived' },
  ];

  const handleDownloadResource = async (attachment: Attachment) => {
    setBusyResourceId(attachment.id);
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
      onError(err instanceof Error ? err.message : 'Unable to download resource.');
    } finally {
      setBusyResourceId(null);
    }
  };

  const handlePreviewResource = async (attachment: Attachment) => {
    const kind = isPreviewableMime(attachment.mimeType, attachment.fileName);
    if (!kind || (kind === 'text' && attachment.fileSize > 2 * 1024 * 1024)) {
      await handleDownloadResource(attachment);
      return;
    }
    setBusyResourceId(attachment.id);
    try {
      const { blob, directUrl } = await fetchAttachmentBlob(ownerId, attachment);
      if (directUrl) {
        if (kind === 'text') {
          const resp = await fetch(directUrl);
          setPreviewData({ attachment, kind, textContent: await resp.text() });
        } else {
          setPreviewData({ attachment, kind, url: directUrl, isObjectUrl: false });
        }
        return;
      }
      if (blob) {
        if (kind === 'text') {
          setPreviewData({ attachment, kind, textContent: await blob.text() });
        } else {
          setPreviewData({
            attachment,
            kind,
            url: URL.createObjectURL(blob),
            isObjectUrl: true,
          });
        }
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load preview.');
    } finally {
      setBusyResourceId(null);
    }
  };

  const closePreview = () => {
    if (previewData?.url && previewData.isObjectUrl) {
      URL.revokeObjectURL(previewData.url);
    }
    setPreviewData(null);
  };

  const renderResourceIcon = (cat: ResourceCategory) => {
    switch (cat) {
      case 'images':
        return <ImageIcon className="w-4 h-4 text-[#00D995]" />;
      case 'videos':
        return <Film className="w-4 h-4 text-sky-400" />;
      case 'code':
        return <Code2 className="w-4 h-4 text-[#00BFA5]" />;
      case 'archives':
        return <Archive className="w-4 h-4 text-amber-400" />;
      case 'models_3d':
        return <Box className="w-4 h-4 text-teal-300" />;
      case 'pdfs':
      case 'documentation':
        return <FileText className="w-4 h-4 text-emerald-400" />;
      case 'research':
        return <BookOpen className="w-4 h-4 text-cyan-400" />;
      default:
        return <FileIcon className="w-4 h-4 text-slate-400" />;
    }
  };

  const metricCards: {
    label: string;
    value: number;
    description: string;
    section: NavSection;
    icon: React.ComponentType<{ className?: string }>;
    accentText: string;
    iconWrap: string;
  }[] = [
    {
      label: 'Total Projects',
      value: animTotal,
      description: 'All workspace projects',
      section: 'projects_all',
      icon: FolderKanban,
      accentText: 'text-slate-900 dark:text-[#F5F7F6]',
      iconWrap: 'bg-[#00D995]/12 text-[#00825A] dark:text-[#00D995]',
    },
    {
      label: 'Active Projects',
      value: animActive,
      description: 'Currently in build',
      section: 'projects_in_progress',
      icon: Activity,
      accentText: 'text-[#00825A] dark:text-[#00D995]',
      iconWrap: 'bg-[#00D995]/12 text-[#00825A] dark:text-[#00D995]',
    },
    {
      label: 'Completed Projects',
      value: animCompleted,
      description: `${counts.completionRate}% completion rate`,
      section: 'projects_completed',
      icon: CheckCircle2,
      accentText: 'text-emerald-700 dark:text-emerald-300',
      iconWrap: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Pending Projects',
      value: animPending,
      description: 'Planned & upcoming',
      section: 'projects_upcoming',
      icon: Clock,
      accentText: 'text-amber-700 dark:text-amber-300',
      iconWrap: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Dropped Projects',
      value: animDropped,
      description: 'Paused or discontinued',
      section: 'projects_dropped',
      icon: XCircle,
      accentText: 'text-rose-700 dark:text-rose-300',
      iconWrap: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
    },
    {
      label: 'Total Resources',
      value: animResources,
      description: formatBytes(counts.totalBytes),
      section: 'resources_files',
      icon: Paperclip,
      accentText: 'text-teal-700 dark:text-[#00BFA5]',
      iconWrap: 'bg-[#00BFA5]/12 text-[#007B6B] dark:text-[#00BFA5]',
    },
  ];

  const quickShortcuts: {
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    action: () => void;
  }[] = [
    { label: 'Create Project', desc: 'Start a new build', icon: FolderPlus, action: onAddProject },
    { label: 'Add Idea', desc: 'Capture a concept', icon: Lightbulb, action: onAddIdea },
    { label: 'Upload Files', desc: 'Store securely', icon: Upload, action: onUploadResource },
    { label: 'Documentation', desc: 'Specs & guides', icon: FileText, action: () => onNavigate('resources_docs') },
    { label: 'Research Library', desc: 'Papers & datasets', icon: BookOpen, action: () => onNavigate('resources_library') },
    { label: 'Launch 3D Studio', desc: 'Design & animate', icon: Box, action: () => onNavigate('studio_3d') },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 dh-card rounded-2xl animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 dh-card rounded-2xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="h-72 dh-card rounded-2xl animate-pulse" />
          <div className="h-72 dh-card rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Welcome Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: EASE_OUT }}
        className="dh-glass relative overflow-hidden rounded-2xl p-5 sm:p-6 lg:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full blur-3xl opacity-25 dark:opacity-20"
          style={{ background: 'radial-gradient(circle, #00D995 0%, transparent 70%)' }}
        />

        <div className="relative flex flex-col gap-5">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F5F7F6]">
                Welcome to D Hub Studio
              </h1>
              <p className="text-sm sm:text-[15px] text-slate-600 dark:text-[#929E98] mt-1.5 max-w-xl">
                Your personal workspace for projects, ideas and innovation.
              </p>
            </div>
            <div className="shrink-0 self-start">
              <LiveClockWidget />
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenSearch}
              className="flex-1 md:max-w-md flex items-center justify-between gap-3 px-4 min-h-[44px] text-sm text-slate-500 dark:text-[#929E98] bg-white/80 dark:bg-[#080B0A]/65 border border-slate-200 dark:border-white/[0.08] rounded-xl hover:border-[#00D995]/40 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Search className="w-4 h-4 text-[#00825A] dark:text-[#00D995] shrink-0" />
                <span className="truncate">Quick search projects, ideas, files...</span>
              </span>
              <kbd className="hidden sm:inline-block text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-[#929E98]">
                Ctrl K
              </kbd>
            </button>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onAddProject}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(0,217,149,0.2)]"
              >
                <Plus className="w-4 h-4" />
                Add Project
              </button>
              <button
                type="button"
                onClick={onAddIdea}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-xs font-semibold text-slate-800 dark:text-[#F5F7F6] bg-white dark:bg-[#101613] border border-slate-200 dark:border-white/[0.1] hover:border-[#00D995]/40 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#00825A] dark:text-[#00BFA5]" />
                Add Idea
              </button>
              <button
                type="button"
                onClick={onUploadResource}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-xs font-semibold text-slate-800 dark:text-[#F5F7F6] bg-white dark:bg-[#101613] border border-slate-200 dark:border-white/[0.1] hover:border-[#00D995]/40 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#00825A] dark:text-[#00D995]" />
                Upload Resource
              </button>
            </div>
          </div>
        </div>
      </motion.section>

      {/* 6 Real Database Metric Cards */}
      <section aria-label="Workspace overview metrics">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {metricCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.button
                key={card.label}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.04, ease: EASE_OUT }}
                onClick={() => onNavigate(card.section)}
                className="dh-card dh-card-interactive text-left rounded-2xl p-4 cursor-pointer group flex flex-col justify-between gap-3 motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D995]/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.iconWrap}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-[#929E98] opacity-0 group-hover:opacity-100 motion-safe:group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
                <div>
                  <p className={`text-2xl font-bold font-mono tabular-nums leading-none ${card.accentText}`}>
                    {card.value}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-slate-800 dark:text-[#F5F7F6] truncate">
                    {card.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#929E98] truncate tabular-nums">
                    {card.description}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Quick Access Shortcuts */}
      <section aria-label="Quick access shortcuts">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] tracking-tight">
            Quick Access
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="dh-glass dh-card-interactive rounded-xl p-3.5 text-left flex items-center gap-3 cursor-pointer motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D995]/40"
              >
                <div className="w-8 h-8 rounded-lg bg-[#00D995]/10 text-[#00825A] dark:text-[#00D995] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F7F6] truncate">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#929E98] truncate">
                    {item.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Project Activity & Recent Resources */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Project Activity */}
        <section className="dh-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
                Project Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#929E98] mt-0.5">
                Recently updated and added builds
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00825A] dark:text-[#00D995] hover:underline cursor-pointer whitespace-nowrap"
            >
              All Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <FolderKanban className="w-7 h-7 text-slate-400 dark:text-[#929E98] mb-2" />
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                No projects yet
              </p>
              <p className="text-xs text-slate-500 dark:text-[#929E98] mt-1 max-w-xs">
                Create your first D Hub Studio project to track progress, tech stack, and resources.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {recentProjects.map((proj) => {
                const resourceCount = resourceCountsByProject.get(proj.id) ?? 0;
                const techPreview = proj.technologies.slice(0, 3);
                return (
                  <li key={proj.id}>
                    <button
                      type="button"
                      onClick={() => onSelectProject(proj.id)}
                      className="w-full px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <CircularMilestoneProgress
                          progress={getDisplayProgress(proj)}
                          status={proj.status}
                          milestone={proj.currentMilestone}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] truncate">
                            {proj.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-[#929E98] mt-0.5 truncate">
                            <span>Updated {formatDate(proj.updatedAt ?? proj.createdAt)}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {resourceCount} {resourceCount === 1 ? 'resource' : 'resources'}
                            </span>
                            {techPreview.length > 0 && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>{techPreview.join(', ')}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <StatusIndicator status={proj.status} compact />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Resources */}
        <section className="dh-card rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
                Recent Resources
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#929E98] mt-0.5">
                Documents, PDFs, media, code, and archives
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('resources_files')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00825A] dark:text-[#00D995] hover:underline cursor-pointer whitespace-nowrap"
            >
              Files &amp; Assets
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentResources.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <FolderOpen className="w-7 h-7 text-slate-400 dark:text-[#929E98] mb-2" />
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                No resources uploaded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-[#929E98] mt-1 max-w-xs">
                Upload project docs, PDFs, images, ZIP archives, or source code to access them quickly here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {recentResources.map((att) => {
                const cat = classifyResourceCategory(att);
                const parentProj =
                  att.parentType === 'project' ? projectMap.get(att.parentId) : undefined;
                const previewable = Boolean(
                  isPreviewableMime(att.mimeType, att.fileName)
                );
                const isBusy = busyResourceId === att.id;

                return (
                  <li
                    key={att.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06] flex items-center justify-center shrink-0">
                        {renderResourceIcon(cat)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] truncate">
                          {att.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#929E98] truncate tabular-nums">
                          {RESOURCE_CATEGORY_LABELS[cat]} · {formatBytes(att.fileSize)}
                          {parentProj ? ` · ${parentProj.title}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {previewable && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handlePreviewResource(att)}
                          title="Preview"
                          aria-label={`Preview ${att.fileName}`}
                          className="p-2 rounded-lg text-slate-500 dark:text-[#929E98] hover:text-[#00825A] dark:hover:text-[#00D995] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDownloadResource(att)}
                        title="Download"
                        aria-label={`Download ${att.fileName}`}
                        className="p-2 rounded-lg text-slate-500 dark:text-[#929E98] hover:text-[#00825A] dark:hover:text-[#00D995] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Status Distribution & Completion Trend */}
      <section className="dh-card rounded-2xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
              Project Status &amp; Progress Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#929E98] mt-0.5 tabular-nums">
              Distribution across {counts.totalProjects} {counts.totalProjects === 1 ? 'project' : 'projects'}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('projects_timeline')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-[#929E98] hover:text-[#00825A] dark:hover:text-[#00D995] cursor-pointer"
            >
              Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports_analytics')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00825A] dark:text-[#00D995] hover:underline cursor-pointer"
            >
              Analytics
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {counts.totalProjects > 0 && (
          <>
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-white/[0.06] flex">
              {statusDistribution.map((seg) => {
                if (seg.count === 0) return null;
                const pct = (seg.count / counts.totalProjects) * 100;
                return (
                  <div
                    key={seg.status}
                    style={{ width: `${pct}%` }}
                    className={`${STATUS_META[seg.status].barClass} transition-all duration-300`}
                    title={`${seg.label}: ${seg.count} (${Math.round(pct)}%)`}
                  />
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {statusDistribution.map((seg) => {
                const pct = Math.round((seg.count / counts.totalProjects) * 100);
                return (
                  <button
                    key={seg.status}
                    type="button"
                    onClick={() => onNavigate(seg.section)}
                    className="text-left p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <StatusIndicator status={seg.status} compact />
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5F7F6]">
                        {seg.count}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#929E98]">
                        {pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <CompletionTrendSparkline projects={projects} activities={activities} />
      </section>

      {/* Preview Modal */}
      {previewData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={closePreview}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[88dvh] rounded-2xl bg-white dark:bg-[#101613] border border-slate-200 dark:border-white/[0.1] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] truncate">
                {previewData.attachment.fileName}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {previewData.url && (
                  <a
                    href={previewData.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F7F6] bg-slate-100 dark:bg-white/[0.07] rounded-lg"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </a>
                )}
                <button
                  type="button"
                  onClick={closePreview}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-slate-50 dark:bg-[#080B0A]">
              {previewData.kind === 'image' && previewData.url && (
                <img
                  src={previewData.url}
                  alt={previewData.attachment.fileName}
                  className="max-h-[72dvh] mx-auto rounded-lg object-contain"
                />
              )}
              {previewData.kind === 'pdf' && previewData.url && (
                <iframe
                  src={previewData.url}
                  title={previewData.attachment.fileName}
                  className="w-full h-[72dvh] rounded-lg border-0 bg-white"
                />
              )}
              {previewData.kind === 'text' && (
                <pre className="text-xs font-mono text-slate-800 dark:text-[#F5F7F6] whitespace-pre-wrap break-words leading-relaxed p-4 rounded-xl bg-white dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06]">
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
