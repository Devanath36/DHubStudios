import React, { useMemo } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Cpu,
  Download,
  FolderKanban,
  Lightbulb,
  Paperclip,
  TrendingUp,
} from 'lucide-react';
import {
  ActivityRecord,
  Attachment,
  Idea,
  Project,
  ProjectStatus,
} from '../types';
import {
  STATUS_META,
  formatBytes,
  getDisplayProgress,
} from '../utils/validation';
import { exportProjectsCsv } from '../utils/exportUtils';
import { StatusIndicator } from './StatusIndicator';

interface ReportsAnalyticsViewProps {
  projects: Project[];
  ideas: Idea[];
  activities: ActivityRecord[];
  attachments: Attachment[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
}

export const ReportsAnalyticsView: React.FC<ReportsAnalyticsViewProps> = ({
  projects,
  ideas,
  activities,
  attachments,
  loading,
  onSelectProject,
}) => {
  const analytics = useMemo(() => {
    const total = projects.length;
    const active = projects.filter((p) => p.status === 'in_progress');
    const completed = projects.filter((p) => p.status === 'completed');
    const upcoming = projects.filter((p) => p.status === 'upcoming');
    const dropped = projects.filter((p) => p.status === 'dropped');
    const archived = projects.filter((p) => p.status === 'archived');

    const nonArchivedTotal = total - archived.length;
    const completionRate =
      nonArchivedTotal > 0
        ? Math.round((completed.length / nonArchivedTotal) * 100)
        : 0;

    const avgActiveProgress =
      active.length > 0
        ? Math.round(
            active.reduce((sum, p) => sum + getDisplayProgress(p), 0) /
              active.length
          )
        : 0;

    const convertedIdeas = ideas.filter((i) => i.isConverted).length;
    const ideaConversionRate =
      ideas.length > 0 ? Math.round((convertedIdeas / ideas.length) * 100) : 0;

    // Top technologies used across live projects and ideas
    const techCounts = new Map<string, { label: string; count: number }>();
    for (const proj of projects) {
      for (const t of proj.technologies) {
        const clean = t.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        const existing = techCounts.get(key);
        techCounts.set(key, {
          label: existing?.label ?? clean,
          count: (existing?.count ?? 0) + 1,
        });
      }
    }
    for (const idea of ideas) {
      for (const t of idea.technologiesRequired) {
        const clean = t.trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        const existing = techCounts.get(key);
        techCounts.set(key, {
          label: existing?.label ?? clean,
          count: (existing?.count ?? 0) + 1,
        });
      }
    }

    const topTech = Array.from(techCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    const maxTechCount = topTech[0]?.count ?? 1;

    const totalAttachmentBytes = attachments.reduce(
      (sum, a) => sum + (a.fileSize || 0),
      0
    );

    const statusRows: {
      status: ProjectStatus;
      label: string;
      count: number;
      pct: number;
    }[] = (
      [
        ['in_progress', 'Active Projects', active.length],
        ['upcoming', 'Pending Projects', upcoming.length],
        ['completed', 'Completed Projects', completed.length],
        ['dropped', 'Dropped Projects', dropped.length],
        ['archived', 'Archived Projects', archived.length],
      ] as [ProjectStatus, string, number][]
    ).map(([status, label, count]) => ({
      status,
      label,
      count,
      pct: total > 0 ? Math.round((count / total) * 100) : 0,
    }));

    return {
      total,
      active,
      completed,
      completionRate,
      avgActiveProgress,
      convertedIdeas,
      ideaConversionRate,
      topTech,
      maxTechCount,
      totalAttachmentBytes,
      statusRows,
    };
  }, [projects, ideas, attachments]);

  const handleDownloadCsv = () => {
    if (projects.length === 0) return;
    exportProjectsCsv(projects);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-24 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs"
            />
          ))}
        </div>
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse shadow-xs" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Real-time metrics computed strictly from your DHub Studios projects, ideas, attachments, and activity logs.
          </p>
        </div>
        <button
          type="button"
          disabled={projects.length === 0}
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Export Projects CSV
        </button>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-emerald-600 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Completion Rate
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
            {analytics.completionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.completed.length} shipped projects
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-blue-600 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg Active Progress
            </span>
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-300">
            {analytics.avgActiveProgress}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across {analytics.active.length} active builds
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-amber-500 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Idea Conversion
            </span>
            <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-300">
            {analytics.ideaConversionRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {analytics.convertedIdeas} of {ideas.length} ideas converted
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-t-2 border-t-indigo-600 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Workspace Footprint
            </span>
            <Paperclip className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {attachments.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatBytes(analytics.totalAttachmentBytes)} · {activities.length}{' '}
            events
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Breakdown */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Project Status Distribution
            </h2>
          </div>

          {analytics.total === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              No projects recorded yet to analyze.
            </p>
          ) : (
            <div className="space-y-3.5">
              {analytics.statusRows.map((row) => (
                <div key={row.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <StatusIndicator status={row.status} compact />
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 font-semibold">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      style={{ width: `${row.pct}%` }}
                      className={`h-full ${STATUS_META[row.status].barClass} transition-all duration-300`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Technology Frequency */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Top Technologies Used
            </h2>
          </div>

          {analytics.topTech.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Add technology tags to projects or ideas to view stack distribution.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.topTech.map((tech) => {
                const widthPct = Math.round(
                  (tech.count / analytics.maxTechCount) * 100
                );
                return (
                  <div key={tech.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {tech.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {tech.count} {tech.count === 1 ? 'record' : 'records'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Active Projects Progress Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Project Progress Report
          </h2>
        </div>

        {projects.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No project records available.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-5">Milestone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {projects.map((proj) => {
                  const pct = getDisplayProgress(proj);
                  return (
                    <tr
                      key={proj.id}
                      onClick={() => onSelectProject(proj.id)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-5 font-semibold text-slate-900 dark:text-slate-100">
                        {proj.title}
                      </td>
                      <td className="py-3 px-4">
                        <StatusIndicator status={proj.status} compact />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300 font-semibold">
                        {pct}%
                      </td>
                      <td className="py-3 px-5 text-slate-600 dark:text-slate-400 truncate max-w-xs">
                        {proj.currentMilestone || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
