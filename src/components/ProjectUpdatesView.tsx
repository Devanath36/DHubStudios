import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  History,
  Search,
  Sparkles,
} from 'lucide-react';
import { ActivityRecord, ActivityType, Project } from '../types';
import {
  STATUS_META,
  formatDateTime,
  getDisplayProgress,
  getTimestampMs,
} from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';

interface ProjectUpdatesViewProps {
  projects: Project[];
  activities: ActivityRecord[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
}

type UpdateFilter = 'all' | 'progress' | 'status' | 'deadline' | 'details';

const PROGRESS_TYPES = new Set<ActivityType>(['project_progress_updated']);
const STATUS_TYPES = new Set<ActivityType>([
  'project_status_changed',
  'project_completed',
  'project_dropped',
]);
const DEADLINE_TYPES = new Set<ActivityType>([
  'project_deadline_added',
  'project_deadline_updated',
]);

export const ProjectUpdatesView: React.FC<ProjectUpdatesViewProps> = ({
  projects,
  activities,
  loading,
  onSelectProject,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<UpdateFilter>('all');

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  const projectActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities
      .filter((act) => act.entityType === 'project')
      .filter((act) => {
        if (filter === 'progress') return PROGRESS_TYPES.has(act.activityType);
        if (filter === 'status') return STATUS_TYPES.has(act.activityType);
        if (filter === 'deadline') return DEADLINE_TYPES.has(act.activityType);
        if (filter === 'details') {
          return (
            act.activityType === 'project_created' ||
            act.activityType === 'project_updated' ||
            act.activityType === 'idea_converted'
          );
        }
        return true;
      })
      .filter((act) => {
        if (!q) return true;
        const projTitle = projectMap.get(act.entityId)?.title ?? act.entityName;
        return (
          projTitle.toLowerCase().includes(q) ||
          act.title.toLowerCase().includes(q) ||
          act.description.toLowerCase().includes(q)
        );
      });
  }, [activities, filter, projectMap, searchQuery]);

  const latestMilestoneSnapshots = useMemo(() => {
    return [...projects]
      .filter(
        (p) =>
          Boolean(p.currentMilestone?.trim()) ||
          Boolean(p.progressDescription?.trim()) ||
          getDisplayProgress(p) > 0
      )
      .sort(
        (a, b) =>
          getTimestampMs(b.updatedAt ?? b.createdAt) -
          getTimestampMs(a.updatedAt ?? a.createdAt)
      )
      .slice(0, 6);
  }, [projects]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
        <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
          Project Updates
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Chronological record of milestone progress, status changes, and deadline updates across your DHub projects.
        </p>
      </div>

      {/* Latest Project Milestone Notes */}
      {latestMilestoneSnapshots.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Latest Milestone Snapshots
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {latestMilestoneSnapshots.map((proj) => {
              const pct = getDisplayProgress(proj);
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onSelectProject(proj.id)}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/80 transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {proj.title}
                      </p>
                      <span className="text-xs font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-300 shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                      {proj.currentMilestone || STATUS_META[proj.status].label}
                    </p>
                    {proj.progressDescription && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {proj.progressDescription}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <StatusIndicator status={proj.status} compact />
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium inline-flex items-center gap-1">
                      Inspect <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Filter Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Updates' },
                { id: 'progress', label: 'Progress & Milestones' },
                { id: 'status', label: 'Status Changes' },
                { id: 'deadline', label: 'Deadlines' },
                { id: 'details', label: 'Created & Edited' },
              ] as { id: UpdateFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  filter === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter updates by project..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
        </div>

        {projectActivities.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="w-7 h-7 text-slate-400 dark:text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No matching project updates found
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Update a project milestone, change its status, or adjust a target completion date to log real-time updates here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {projectActivities.map((act) => {
              const linkedProject = projectMap.get(act.entityId);
              const isDeadline = DEADLINE_TYPES.has(act.activityType);
              const isComplete = act.activityType === 'project_completed';

              return (
                <li
                  key={act.id}
                  className="px-5 py-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                      {isComplete ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : isDeadline ? (
                        <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <FolderKanban className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {linkedProject?.title || act.entityName}
                        </span>
                        <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                          {act.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {act.description}
                      </p>
                      {(act.previousValue || act.newValue) && (
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          {act.previousValue ? `${act.previousValue} -> ` : ''}
                          {act.newValue}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatDateTime(act.createdAt)}
                    </span>
                    {linkedProject && (
                      <button
                        type="button"
                        onClick={() => onSelectProject(linkedProject.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg transition-colors cursor-pointer"
                      >
                        Open
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
