import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Clock,
  FolderKanban,
  Layers,
} from 'lucide-react';
import { NavSection, Project } from '../types';
import {
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
} from '../utils/validation';

interface ProjectOverviewWidgetProps {
  projects: Project[];
  onNavigate: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
}

export const ProjectOverviewWidget: React.FC<ProjectOverviewWidgetProps> = ({
  projects,
  onNavigate,
  onSelectProject,
}) => {
  const { activeProjects, avgProgress, deadlinesWithin7Days, leadActiveProject } =
    useMemo(() => {
      const active = projects.filter((p) => p.status === 'in_progress');
      const totalPct = active.reduce(
        (sum, p) => sum + getDisplayProgress(p),
        0
      );
      const average =
        active.length > 0 ? Math.round(totalPct / active.length) : 0;

      const within7Days = projects
        .filter(
          (p) =>
            Boolean(p.expectedCompletionDate) &&
            p.status !== 'completed' &&
            p.status !== 'dropped' &&
            p.status !== 'archived'
        )
        .map((p) => ({
          project: p,
          daysLeft: getDaysFromToday(p.expectedCompletionDate!) ?? -1,
        }))
        .filter((entry) => entry.daysLeft >= 0 && entry.daysLeft <= 7)
        .sort((a, b) => a.daysLeft - b.daysLeft);

      const lead = active[0] ?? null;

      return {
        activeProjects: active,
        avgProgress: average,
        deadlinesWithin7Days: within7Days,
        leadActiveProject: lead,
      };
    }, [projects]);

  const hasWorkInProgress = activeProjects.length > 0;
  const nextDeadline = deadlinesWithin7Days[0] ?? null;

  return (
    <section
      aria-label="Project Overview"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Project Overview
          </h2>
        </div>

        <div
          aria-label={`Work-in-Progress status: ${hasWorkInProgress ? 'Active' : 'Idle'}`}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
            hasWorkInProgress ? 'text-blue-700 dark:text-blue-300' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Work-in-Progress</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-medium">
            {hasWorkInProgress ? 'Active' : 'Idle'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 pt-4">
        {/* Metric 1: Total Active Projects */}
        <button
          type="button"
          onClick={() => onNavigate('projects_in_progress')}
          className="relative z-0 hover:z-10 text-left p-3 -m-1 md:m-0 md:p-3 md:pr-5 hover:bg-slate-50/90 dark:hover:bg-slate-800/80 hover:shadow-md dark:hover:shadow-slate-950/50 motion-safe:hover:scale-[1.015] motion-safe:active:scale-[0.995] rounded-lg transition-[transform,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              Active Projects
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors shrink-0" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-300">
            {activeProjects.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {hasWorkInProgress
              ? `${avgProgress}% average build progress`
              : 'No active builds currently running'}
          </p>
        </button>

        {/* Metric 2: Upcoming Deadlines Within 7 Days */}
        <button
          type="button"
          onClick={() =>
            nextDeadline
              ? onSelectProject(nextDeadline.project.id)
              : onNavigate('calendar')
          }
          className="relative z-0 hover:z-10 text-left p-3 -m-1 md:m-0 md:p-3 md:px-5 hover:bg-slate-50/90 dark:hover:bg-slate-800/80 hover:shadow-md dark:hover:shadow-slate-950/50 motion-safe:hover:scale-[1.015] motion-safe:active:scale-[0.995] rounded-lg transition-[transform,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              Deadlines Within 7 Days
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors shrink-0" />
          </div>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              deadlinesWithin7Days.length > 0
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {deadlinesWithin7Days.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {nextDeadline
              ? `Next: ${nextDeadline.project.title} (${
                  nextDeadline.daysLeft === 0
                    ? 'Due today'
                    : nextDeadline.daysLeft === 1
                      ? 'Due tomorrow'
                      : `${nextDeadline.daysLeft}d left · ${formatIsoDate(nextDeadline.project.expectedCompletionDate)}`
                })`
              : 'No deadlines scheduled in the next 7 days'}
          </p>
        </button>

        {/* Metric 3: Work-in-Progress Status Indicator */}
        <button
          type="button"
          onClick={() =>
            leadActiveProject
              ? onSelectProject(leadActiveProject.id)
              : onNavigate('projects_in_progress')
          }
          className="relative z-0 hover:z-10 text-left p-3 -m-1 md:m-0 md:p-3 md:pl-5 hover:bg-slate-50/90 dark:hover:bg-slate-800/80 hover:shadow-md dark:hover:shadow-slate-950/50 motion-safe:hover:scale-[1.015] motion-safe:active:scale-[0.995] rounded-lg transition-[transform,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              Work-in-Progress Status
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors shrink-0" />
          </div>
          <div className="mt-2 flex items-center gap-2 min-w-0">
            <span
              className={`text-lg sm:text-xl font-bold tracking-tight truncate ${
                hasWorkInProgress ? 'text-blue-700 dark:text-blue-300' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {hasWorkInProgress ? 'Work-in-Progress' : 'No Active WIP'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {leadActiveProject
              ? `Current focus: ${leadActiveProject.title} (${getDisplayProgress(leadActiveProject)}%)`
              : 'Start or resume a project to activate WIP'}
          </p>
        </button>
      </div>
    </section>
  );
};
