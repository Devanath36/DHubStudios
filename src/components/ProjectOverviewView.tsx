import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  Lightbulb,
  Paperclip,
  Plus,
  XCircle,
} from 'lucide-react';
import { Attachment, Idea, NavSection, Project } from '../types';
import {
  STATUS_META,
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
  isProjectOverdue,
} from '../utils/validation';
import { ProjectOverviewWidget } from './ProjectOverviewWidget';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';
import { StatusIndicator } from './StatusIndicator';

interface ProjectOverviewViewProps {
  projects: Project[];
  ideas: Idea[];
  attachments: Attachment[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
  onAddProject: () => void;
}

export const ProjectOverviewView: React.FC<ProjectOverviewViewProps> = ({
  projects,
  ideas,
  attachments,
  loading,
  onNavigate,
  onSelectProject,
  onAddProject,
}) => {
  const stats = useMemo(() => {
    const active = projects.filter((p) => p.status === 'in_progress');
    const pending = projects.filter((p) => p.status === 'upcoming');
    const completed = projects.filter((p) => p.status === 'completed');
    const dropped = projects.filter((p) => p.status === 'dropped');
    const archived = projects.filter((p) => p.status === 'archived');

    const atRisk = projects
      .filter(
        (p) =>
          Boolean(p.expectedCompletionDate) &&
          p.status !== 'completed' &&
          p.status !== 'dropped' &&
          p.status !== 'archived'
      )
      .map((p) => ({
        project: p,
        daysLeft: getDaysFromToday(p.expectedCompletionDate!) ?? 0,
        overdue: isProjectOverdue(p),
      }))
      .filter((item) => item.overdue || item.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return {
      active,
      pending,
      completed,
      dropped,
      archived,
      atRisk,
    };
  }, [projects]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
          <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        </div>
      </div>
    );
  }

  const statusTiles: {
    label: string;
    count: number;
    section: NavSection;
    icon: React.ComponentType<{ className?: string }>;
    toneClass: string;
  }[] = [
    {
      label: 'Active Builds',
      count: stats.active.length,
      section: 'projects_in_progress',
      icon: Clock,
      toneClass: 'text-blue-700 dark:text-blue-300',
    },
    {
      label: 'Pending / Queued',
      count: stats.pending.length,
      section: 'projects_upcoming',
      icon: CalendarClock,
      toneClass: 'text-amber-700 dark:text-amber-300',
    },
    {
      label: 'Completed',
      count: stats.completed.length,
      section: 'projects_completed',
      icon: CheckCircle2,
      toneClass: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      label: 'Dropped',
      count: stats.dropped.length,
      section: 'projects_dropped',
      icon: XCircle,
      toneClass: 'text-rose-700 dark:text-rose-300',
    },
    {
      label: 'Archived',
      count: stats.archived.length,
      section: 'projects_archived',
      icon: Archive,
      toneClass: 'text-violet-700 dark:text-violet-300',
    },
    {
      label: 'Project Ideas',
      count: ideas.length,
      section: 'ideas',
      icon: Lightbulb,
      toneClass: 'text-indigo-700 dark:text-indigo-300',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Project Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Portfolio-wide status breakdown, active build progress, and deadline risk from live workspace records.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('projects_all')}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <FolderKanban className="w-3.5 h-3.5" />
            Directory ({projects.length})
          </button>
          <button
            type="button"
            onClick={onAddProject}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Project
          </button>
        </div>
      </div>

      <ProjectOverviewWidget
        projects={projects}
        onNavigate={onNavigate}
        onSelectProject={onSelectProject}
      />

      {/* Portfolio Bucket Counts */}
      <section aria-label="Portfolio category totals">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {statusTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={() => onNavigate(tile.section)}
                className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                    {tile.label}
                  </span>
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${tile.toneClass}`} />
                </div>
                <p
                  className={`mt-2 text-2xl font-bold font-mono tabular-nums ${tile.toneClass}`}
                >
                  {tile.count}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Milestones */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active Builds &amp; Milestones
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live progress across {stats.active.length} active{' '}
                {stats.active.length === 1 ? 'project' : 'projects'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_in_progress')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.active.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No active builds right now. Move a queued project to In Progress or create a new project.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {stats.active.map((proj) => {
                const pct = getDisplayProgress(proj);
                const attCount = attachments.filter(
                  (a) => a.parentType === 'project' && a.parentId === proj.id
                ).length;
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
                            {proj.currentMilestone || 'No milestone set'}
                            {proj.expectedCompletionDate
                              ? ` · Target ${formatIsoDate(proj.expectedCompletionDate)}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {attCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="w-3 h-3" />
                            {attCount}
                          </span>
                        )}
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Deadline Watch & Pending Queue */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Deadline Watch (14 Days &amp; Overdue)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Target completion dates requiring attention
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_timeline')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.atRisk.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No overdue projects or target deadlines in the next 14 days.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {stats.atRisk.map(({ project, daysLeft, overdue }) => (
                <li key={project.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {project.title}
                        </p>
                        <StatusIndicator status={project.status} compact />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        Target {formatIsoDate(project.expectedCompletionDate)} ·{' '}
                        {STATUS_META[project.status].shortLabel}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold font-mono tabular-nums shrink-0 ${
                        overdue
                          ? 'text-red-600 dark:text-red-400 inline-flex items-center gap-1'
                          : daysLeft <= 3
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {overdue && <AlertTriangle className="w-3.5 h-3.5" />}
                      {overdue
                        ? `${Math.abs(daysLeft)}d overdue`
                        : daysLeft === 0
                          ? 'Due today'
                          : `${daysLeft}d left`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
