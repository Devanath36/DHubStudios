import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  FolderKanban,
  History,
  Plus,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  ActivityRecord,
  NavSection,
  Project,
  ProjectStatus,
} from '../types';
import {
  STATUS_META,
  formatDate,
  formatDateTime,
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
  getTimestampMs,
  isProjectOverdue,
} from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';
import { LiveClockWidget } from './LiveClockWidget';
import { ProjectOverviewWidget } from './ProjectOverviewWidget';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { CompletionTrendSparkline } from './CompletionTrendSparkline';

interface DashboardViewProps {
  projects: Project[];
  activities: ActivityRecord[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
  onAddProject: () => void;
  onAddIdea?: () => void;
}

interface ProjectEventItem {
  key: string;
  project: Project;
  kind: 'Start Date' | 'Target Completion';
  isoDate: string;
  daysUntil: number;
}

interface RecentUpdateItem {
  id: string;
  title: string;
  description: string;
  projectId: string;
  projectName: string;
  timestampMs: number;
  formattedTime: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  activities,
  loading,
  onNavigate,
  onSelectProject,
  onAddProject,
  onAddIdea,
}) => {
  const counts = useMemo(() => {
    const totalProjects = projects.length;
    const upcoming = projects.filter((p) => p.status === 'upcoming').length;
    const inProgress = projects.filter((p) => p.status === 'in_progress').length;
    const completed = projects.filter((p) => p.status === 'completed').length;
    const dropped = projects.filter((p) => p.status === 'dropped').length;
    const archived = projects.filter((p) => p.status === 'archived').length;
    const nonArchivedTotal = totalProjects - archived;
    const completionRate =
      nonArchivedTotal > 0
        ? Math.round((completed / nonArchivedTotal) * 100)
        : 0;
    const activeProjects = projects.filter((p) => p.status === 'in_progress');
    const avgActiveProgress =
      activeProjects.length > 0
        ? Math.round(
            activeProjects.reduce((sum, p) => sum + getDisplayProgress(p), 0) /
              activeProjects.length
          )
        : 0;

    return {
      totalProjects,
      upcoming,
      inProgress,
      completed,
      dropped,
      archived,
      nonArchivedTotal,
      completionRate,
      avgActiveProgress,
    };
  }, [projects]);

  const animatedTotal = useAnimatedNumber(loading ? 0 : counts.totalProjects, 650);
  const animatedUpcoming = useAnimatedNumber(loading ? 0 : counts.upcoming, 600);
  const animatedInProgress = useAnimatedNumber(loading ? 0 : counts.inProgress, 650);
  const animatedCompleted = useAnimatedNumber(loading ? 0 : counts.completed, 700);
  const animatedNonArchived = useAnimatedNumber(
    loading ? 0 : counts.nonArchivedTotal,
    700
  );
  const animatedCompletionRate = useAnimatedNumber(
    loading ? 0 : counts.completionRate,
    800
  );
  const animatedAvgActiveProgress = useAnimatedNumber(
    loading ? 0 : counts.avgActiveProgress,
    800
  );
  const animatedArchived = useAnimatedNumber(loading ? 0 : counts.archived, 600);
  const animatedDropped = useAnimatedNumber(loading ? 0 : counts.dropped, 600);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  const recentUpdates = useMemo<RecentUpdateItem[]>(() => {
    const projectActivities = activities
      .filter((act) => act.entityType === 'project' && projectMap.has(act.entityId))
      .slice(0, 6)
      .map((act) => ({
        id: act.id,
        title: act.title,
        description: act.description,
        projectId: act.entityId,
        projectName: projectMap.get(act.entityId)?.title || act.entityName,
        timestampMs: getTimestampMs(act.createdAt),
        formattedTime: formatDateTime(act.createdAt),
      }));

    if (projectActivities.length > 0) {
      return projectActivities;
    }

    // Fallback to recently modified/created real projects if activity log is empty
    return [...projects]
      .sort(
        (a, b) =>
          getTimestampMs(b.updatedAt ?? b.createdAt) -
          getTimestampMs(a.updatedAt ?? a.createdAt)
      )
      .slice(0, 6)
      .map((proj) => ({
        id: `proj-update-${proj.id}`,
        title: STATUS_META[proj.status].label,
        description:
          proj.progressDescription?.trim() ||
          proj.currentMilestone?.trim() ||
          proj.description,
        projectId: proj.id,
        projectName: proj.title,
        timestampMs: getTimestampMs(proj.updatedAt ?? proj.createdAt),
        formattedTime: formatDate(proj.updatedAt ?? proj.createdAt),
      }));
  }, [activities, projectMap, projects]);

  const upcomingDeadlines = useMemo(
    () =>
      projects
        .filter(
          (p) =>
            Boolean(p.expectedCompletionDate) &&
            p.status !== 'completed' &&
            p.status !== 'dropped'
        )
        .map((p) => ({
          project: p,
          diff: getDaysFromToday(p.expectedCompletionDate!) ?? 0,
          overdue: isProjectOverdue(p),
        }))
        .sort((a, b) => a.diff - b.diff)
        .slice(0, 5),
    [projects]
  );

  const upcomingEvents = useMemo<ProjectEventItem[]>(() => {
    const events: ProjectEventItem[] = [];
    for (const proj of projects) {
      if (proj.status === 'dropped' || proj.status === 'archived') continue;

      if (proj.startDate) {
        const diff = getDaysFromToday(proj.startDate);
        if (diff !== null && diff >= 0) {
          events.push({
            key: `${proj.id}-start`,
            project: proj,
            kind: 'Start Date',
            isoDate: proj.startDate,
            daysUntil: diff,
          });
        }
      }

      if (proj.expectedCompletionDate && proj.status !== 'completed') {
        const diff = getDaysFromToday(proj.expectedCompletionDate);
        if (diff !== null && diff >= 0) {
          events.push({
            key: `${proj.id}-end`,
            project: proj,
            kind: 'Target Completion',
            isoDate: proj.expectedCompletionDate,
            daysUntil: diff,
          });
        }
      }
    }

    return events
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 6);
  }, [projects]);

  const activeProgressProjects = useMemo(
    () =>
      projects
        .filter((p) => p.status === 'in_progress' || p.status === 'upcoming')
        .slice(0, 5),
    [projects]
  );

  const distribution: {
    status: ProjectStatus;
    label: string;
    count: number;
    section: NavSection;
  }[] = [
    {
      status: 'upcoming',
      label: 'Upcoming',
      count: counts.upcoming,
      section: 'projects_upcoming',
    },
    {
      status: 'in_progress',
      label: 'Active / Working',
      count: counts.inProgress,
      section: 'projects_in_progress',
    },
    {
      status: 'completed',
      label: 'Completed',
      count: counts.completed,
      section: 'projects_completed',
    },
    {
      status: 'dropped',
      label: 'Dropped',
      count: counts.dropped,
      section: 'projects_dropped',
    },
    {
      status: 'archived',
      label: 'Archived',
      count: counts.archived,
      section: 'projects_archived',
    },
  ];

  const statCards: {
    label: string;
    value: number;
    section: NavSection;
    hint: string;
    accentBorder: string;
    valueClass: string;
  }[] = [
    {
      label: 'Total Projects',
      value: counts.totalProjects,
      section: 'projects_all',
      hint: 'All tracked projects',
      accentBorder: 'border-t-2 border-t-indigo-600',
      valueClass: 'text-slate-900 dark:text-slate-100',
    },
    {
      label: 'Upcoming Projects',
      value: counts.upcoming,
      section: 'projects_upcoming',
      hint: 'Planned & queued',
      accentBorder: 'border-t-2 border-t-amber-600',
      valueClass: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Active / Working',
      value: counts.inProgress,
      section: 'projects_in_progress',
      hint: 'Currently building',
      accentBorder: 'border-t-2 border-t-blue-600',
      valueClass: 'text-blue-700 dark:text-blue-300',
    },
    {
      label: 'Completed Projects',
      value: counts.completed,
      section: 'projects_completed',
      hint: 'Delivered builds',
      accentBorder: 'border-t-2 border-t-emerald-600',
      valueClass: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Dropped Projects',
      value: counts.dropped,
      section: 'projects_dropped',
      hint: 'Paused or stopped',
      accentBorder: 'border-t-2 border-t-rose-500',
      valueClass: 'text-rose-700 dark:text-rose-300',
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 animate-pulse shadow-xs"
            >
              <div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded mb-3" />
              <div className="h-7 w-12 bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
          ))}
        </div>
        <div className="h-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
          <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header + Live Clock + Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Overview Dashboard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            D Hub Studios · Plan. Build. Innovate. Track real-time project status counts, deadlines, and recent updates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          <LiveClockWidget />
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onAddIdea && (
              <button
                type="button"
                onClick={onAddIdea}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                New Idea
              </button>
            )}
            <button
              type="button"
              onClick={onAddProject}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        </div>
      </div>

      {/* Quick Stats Summary Widget */}
      <section
        aria-label="Quick stats summary"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 shadow-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('projects_all')}
            className="text-left rounded-lg p-3.5 sm:p-4 border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 hover:bg-slate-50/90 dark:hover:bg-slate-800/60 hover:shadow-xs motion-safe:hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-out cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors duration-200">
                <FolderKanban className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 motion-safe:group-hover:scale-110 transition-transform duration-200" />
                Total Projects
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 opacity-0 motion-safe:-translate-x-1 group-hover:opacity-100 motion-safe:group-hover:translate-x-0 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-all duration-200 shrink-0" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-none">
              {animatedTotal}
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {animatedInProgress} active · {animatedUpcoming} upcoming
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reports_analytics')}
            className="text-left rounded-lg p-3.5 sm:p-4 border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 hover:bg-slate-50/90 dark:hover:bg-slate-800/60 hover:shadow-xs motion-safe:hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-out cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors duration-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 motion-safe:group-hover:scale-110 transition-transform duration-200" />
                Completion Rate
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors duration-200">
                {animatedCompleted}/{animatedNonArchived}
              </span>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 leading-none">
              {animatedCompletionRate}%
            </p>
            <div className="mt-2.5 h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{ width: `${animatedCompletionRate}%` }}
                className="h-full bg-emerald-600 dark:bg-emerald-500 group-hover:bg-emerald-500 dark:group-hover:bg-emerald-400 rounded-full transition-colors duration-200"
              />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('projects_in_progress')}
            className="text-left rounded-lg p-3.5 sm:p-4 border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 hover:bg-slate-50/90 dark:hover:bg-slate-800/60 hover:shadow-xs motion-safe:hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-out cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors duration-200">
                <TrendingUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 motion-safe:group-hover:scale-110 transition-transform duration-200" />
                Active Build Progress
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 opacity-0 motion-safe:-translate-x-1 group-hover:opacity-100 motion-safe:group-hover:translate-x-0 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-all duration-200 shrink-0" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 leading-none">
              {animatedAvgActiveProgress}%
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Across {animatedInProgress} active{' '}
              {counts.inProgress === 1 ? 'project' : 'projects'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('projects_completed')}
            className="text-left rounded-lg p-3.5 sm:p-4 border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 hover:bg-slate-50/90 dark:hover:bg-slate-800/60 hover:shadow-xs motion-safe:hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-out cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors duration-200">
                <Target className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0 motion-safe:group-hover:scale-110 transition-transform duration-200" />
                Completed Builds
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 opacity-0 motion-safe:-translate-x-1 group-hover:opacity-100 motion-safe:group-hover:translate-x-0 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-all duration-200 shrink-0" />
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-none">
              {animatedCompleted}
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {animatedArchived} archived · {animatedDropped} dropped
            </p>
          </button>
        </div>

        <CompletionTrendSparkline projects={projects} activities={activities} />
      </section>

      {/* Project Overview Summary Widget */}
      <ProjectOverviewWidget
        projects={projects}
        onNavigate={onNavigate}
        onSelectProject={onSelectProject}
      />

      {/* Core Project Planning Counts */}
      <section aria-label="Project overview statistics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {statCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.section)}
              className={`text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${card.accentBorder} rounded-xl p-4 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/80 hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer group`}
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
              <p
                className={`mt-2 text-2xl font-bold font-mono tabular-nums ${card.valueClass}`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors">
                {card.hint}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Project Status Distribution */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Project Status Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Distribution across {counts.totalProjects}{' '}
              {counts.totalProjects === 1 ? 'project' : 'projects'}
            </p>
          </div>
          <div className="flex items-center gap-4 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onNavigate('projects_timeline')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
            >
              Project Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects_all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline cursor-pointer"
            >
              All Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {counts.totalProjects === 0 ? (
          <div className="py-5 text-sm text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              No projects recorded yet. Create your first project to track deadlines, updates, and milestones.
            </span>
            <button
              type="button"
              onClick={onAddProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Project
            </button>
          </div>
        ) : (
          <>
            <div className="h-3 w-full rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
              {distribution.map((seg) => {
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

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              {distribution.map((seg) => {
                const pct =
                  counts.totalProjects > 0
                    ? Math.round((seg.count / counts.totalProjects) * 100)
                    : 0;
                return (
                  <button
                    key={seg.status}
                    type="button"
                    onClick={() => onNavigate(seg.section)}
                    className="text-left p-2 -m-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <StatusIndicator status={seg.status} compact />
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                        {seg.count}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Upcoming Deadlines & Upcoming Project Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Deadlines */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Deadlines
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline cursor-pointer"
            >
              Project Calendar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No upcoming deadlines
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Set an Expected Completion Date on any project to monitor target deadlines here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingDeadlines.map(({ project, diff, overdue }) => (
                <li key={project.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {project.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        Due {formatIsoDate(project.expectedCompletionDate)} ·{' '}
                        {STATUS_META[project.status].label}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {overdue ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 tabular-nums">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {Math.abs(diff)}d overdue
                        </span>
                      ) : diff === 0 ? (
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                          Due today
                        </span>
                      ) : (
                        <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {diff}d left
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Project Events */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Project Events
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_timeline')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline cursor-pointer"
            >
              Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No scheduled project events
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Projects with upcoming Start Dates or Target Completion Dates appear on your schedule here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingEvents.map((ev) => (
                <li key={ev.key}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(ev.project.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {ev.project.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {ev.kind} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatIsoDate(ev.isoDate)}
                        </span>
                      </p>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70">
                      {ev.daysUntil === 0
                        ? 'Today'
                        : ev.daysUntil === 1
                          ? 'Tomorrow'
                          : `In ${ev.daysUntil}d`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Project Updates & Active Working Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Project Updates */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent Project Updates
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline cursor-pointer"
            >
              All Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentUpdates.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No project updates yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Real project milestones, status updates, and build edits will appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {recentUpdates.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(item.projectId)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.projectName}
                      </p>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5 truncate">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 pt-0.5">
                      {item.formattedTime}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Active / Upcoming Focus */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active &amp; Upcoming Focus
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_in_progress')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline cursor-pointer"
            >
              Active Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeProgressProjects.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <FolderKanban className="w-6 h-6 text-slate-400 dark:text-slate-500 mb-2" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No active or upcoming projects
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Create a project or change a project status to In Progress or Upcoming to track progress here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {activeProgressProjects.map((proj) => {
                const pct = getDisplayProgress(proj);
                return (
                  <li key={proj.id}>
                    <button
                      type="button"
                      onClick={() => onSelectProject(proj.id)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CircularMilestoneProgress
                          progress={pct}
                          status={proj.status}
                          milestone={proj.currentMilestone}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {proj.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {proj.currentMilestone || 'No active milestone'}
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
      </div>
    </div>
  );
};
