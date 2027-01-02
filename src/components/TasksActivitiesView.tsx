import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FolderKanban,
  Lightbulb,
} from 'lucide-react';
import { ActivityRecord, Idea, Project, ProjectStatus } from '../types';
import {
  STATUS_META,
  formatDateTime,
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
  isProjectOverdue,
} from '../utils/validation';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';
import { StatusIndicator } from './StatusIndicator';

interface TasksActivitiesViewProps {
  projects: Project[];
  ideas: Idea[];
  activities: ActivityRecord[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onSelectIdea: (ideaId: string) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => Promise<void>;
}

type ActivityEntityFilter = 'all' | 'project' | 'idea';

export const TasksActivitiesView: React.FC<TasksActivitiesViewProps> = ({
  projects,
  ideas,
  activities,
  loading,
  onSelectProject,
  onSelectIdea,
  onQuickStatusChange,
}) => {
  const [entityFilter, setEntityFilter] = useState<ActivityEntityFilter>('all');

  const actionableTasks = useMemo(() => {
    return projects
      .filter((p) => p.status === 'in_progress' || p.status === 'upcoming')
      .map((p) => ({
        project: p,
        progress: getDisplayProgress(p),
        daysLeft: p.expectedCompletionDate
          ? getDaysFromToday(p.expectedCompletionDate)
          : null,
        overdue: isProjectOverdue(p),
      }))
      .sort((a, b) => {
        if (a.overdue && !b.overdue) return -1;
        if (!a.overdue && b.overdue) return 1;
        if (a.daysLeft !== null && b.daysLeft !== null) {
          return a.daysLeft - b.daysLeft;
        }
        if (a.daysLeft !== null) return -1;
        if (b.daysLeft !== null) return 1;
        return a.project.status === 'in_progress' ? -1 : 1;
      });
  }, [projects]);

  const projectIds = useMemo(() => new Set(projects.map((p) => p.id)), [projects]);
  const ideaIds = useMemo(() => new Set(ideas.map((i) => i.id)), [ideas]);

  const filteredActivities = useMemo(() => {
    return activities.filter((act) =>
      entityFilter === 'all' ? true : act.entityType === entityFilter
    );
  }, [activities, entityFilter]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
          <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#17231D] dark:text-[#F5F7F6] tracking-tight">
          Tasks &amp; Activities
        </h1>
        <p className="text-sm text-[#526158] dark:text-[#A0ADA6] mt-1">
          Active build milestones, pending project queue, and the complete audit trail of workspace activities.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Actionable Builds</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-300">
            {actionableTasks.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overdue Targets</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-300">
            {actionableTasks.filter((t) => t.overdue).length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Logged Activities</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {activities.length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Queue</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
            {projects.filter((p) => p.status === 'upcoming').length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Milestone Tasks */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Active Milestones &amp; Queue
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {actionableTasks.length} items
            </span>
          </div>

          {actionableTasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#526158] dark:text-[#A0ADA6]">
              No active or pending project milestones right now.
            </div>
          ) : (
            <ul className="divide-y divide-[#DCE5DF] dark:divide-slate-800">
              <AnimatePresence initial={false} mode="popLayout">
                {actionableTasks.map(({ project, progress, daysLeft, overdue }) => (
                  <motion.li
                    key={project.id}
                    layout
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -20, scale: 0.96 }}
                    transition={{
                      type: 'spring',
                      stiffness: 400,
                      damping: 30,
                      mass: 0.85,
                    }}
                    className="px-5 py-4 hover:bg-[#E1F7EE]/55 dark:hover:bg-slate-800/80 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProject(project.id)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                    >
                      <CircularMilestoneProgress
                        progress={progress}
                        status={project.status}
                        milestone={project.currentMilestone}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17231D] dark:text-slate-100 truncate">
                          {project.title}
                        </p>
                        <p className="text-xs text-[#526158] dark:text-[#A0ADA6] truncate mt-0.5">
                          {project.currentMilestone || STATUS_META[project.status].label}
                        </p>
                        {project.expectedCompletionDate && (
                          <p
                            className={`text-[11px] font-mono tabular-nums mt-0.5 inline-flex items-center gap-1 ${
                              overdue ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-[#718078] dark:text-[#A0ADA6]'
                            }`}
                          >
                            <CalendarClock className="w-3 h-3" />
                            {formatIsoDate(project.expectedCompletionDate)}
                            {daysLeft !== null &&
                              (overdue
                                ? ` (${Math.abs(daysLeft)}d overdue)`
                                : daysLeft === 0
                                  ? ' (Due today)'
                                  : ` (${daysLeft}d left)`)}
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <StatusIndicator status={project.status} compact />
                      {project.status === 'upcoming' ? (
                        <button
                          type="button"
                          onClick={() =>
                            void onQuickStatusChange(project.id, 'in_progress')
                          }
                          className="px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors cursor-pointer"
                        >
                          Start
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            void onQuickStatusChange(project.id, 'completed')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#007B56] dark:text-emerald-300 bg-[#E1F7EE] dark:bg-emerald-950/50 hover:bg-[#CDEEE1] dark:hover:bg-emerald-900/60 rounded-lg transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Complete
                        </button>
                      )}
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        {/* Full Workspace Activity Log */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Workspace Activity Ledger
              </h2>
            </div>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'project', label: 'Projects' },
                  { id: 'idea', label: 'Ideas' },
                ] as { id: ActivityEntityFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEntityFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                    entityFilter === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No activities recorded for this filter yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
              {filteredActivities.map((act) => {
                const canOpenProject =
                  act.entityType === 'project' && projectIds.has(act.entityId);
                const canOpenIdea =
                  act.entityType === 'idea' && ideaIds.has(act.entityId);

                return (
                  <li key={act.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                          {act.entityType === 'idea' ? (
                            <Lightbulb className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <FolderKanban className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {act.title} ·{' '}
                            <span className="text-slate-600 dark:text-slate-400 font-medium">
                              {act.entityName}
                            </span>
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            {act.description}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 mt-1">
                            {formatDateTime(act.createdAt)}
                          </p>
                        </div>
                      </div>

                      {(canOpenProject || canOpenIdea) && (
                        <button
                          type="button"
                          onClick={() =>
                            canOpenProject
                              ? onSelectProject(act.entityId)
                              : onSelectIdea(act.entityId)
                          }
                          className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
                        >
                          View
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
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
