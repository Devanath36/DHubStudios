import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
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
} from '../types';
import {
  STATUS_META,
  formatBytes,
  getDisplayProgress,
} from '../utils/validation';
import {
  computeWorkspaceAnalytics,
  exportAnalyticsReportCsv,
  exportAnalyticsReportPdf,
  exportProjectsCsv,
} from '../utils/exportUtils';
import { StatusIndicator } from './StatusIndicator';

interface ReportsAnalyticsViewProps {
  projects: Project[];
  ideas: Idea[];
  activities: ActivityRecord[];
  attachments: Attachment[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onSuccess?: (message: string) => void;
  onError?: (message: string) => void;
}

export const ReportsAnalyticsView: React.FC<ReportsAnalyticsViewProps> = ({
  projects,
  ideas,
  activities,
  attachments,
  loading,
  onSelectProject,
  onSuccess,
  onError,
}) => {
  const [csvMenuOpen, setCsvMenuOpen] = useState(false);
  const csvMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!csvMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        csvMenuRef.current &&
        !csvMenuRef.current.contains(e.target as Node)
      ) {
        setCsvMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCsvMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [csvMenuOpen]);

  const analytics = useMemo(
    () =>
      computeWorkspaceAnalytics({ projects, ideas, activities, attachments }),
    [projects, ideas, activities, attachments]
  );

  const hasAnyData =
    projects.length > 0 ||
    ideas.length > 0 ||
    attachments.length > 0 ||
    activities.length > 0;

  const handleExportPdf = () => {
    if (!hasAnyData) return;
    try {
      exportAnalyticsReportPdf({ projects, ideas, activities, attachments });
      onSuccess?.('Analytics report exported as PDF.');
    } catch {
      onError?.('Could not generate the PDF report. Please try again.');
    }
  };

  const handleExportAnalyticsCsv = () => {
    setCsvMenuOpen(false);
    if (!hasAnyData) return;
    try {
      exportAnalyticsReportCsv({ projects, ideas, activities, attachments });
      onSuccess?.('Analytics report exported as CSV.');
    } catch {
      onError?.('Could not export the analytics CSV. Please try again.');
    }
  };

  const handleExportProjectsCsv = () => {
    setCsvMenuOpen(false);
    if (projects.length === 0) return;
    try {
      exportProjectsCsv(projects);
      onSuccess?.('Projects directory exported as CSV.');
    } catch {
      onError?.('Could not export projects CSV. Please try again.');
    }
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
            Real-time metrics computed strictly from your D Hub Studio projects, ideas, attachments, and activity logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            disabled={!hasAnyData}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            Export PDF
          </button>

          <div ref={csvMenuRef} className="relative">
            <button
              type="button"
              disabled={!hasAnyData}
              onClick={() => setCsvMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={csvMenuOpen}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Export CSV
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  csvMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {csvMenuOpen && (
              <div
                role="menu"
                aria-label="CSV export options"
                className="absolute right-0 mt-1.5 w-64 z-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg p-1.5 space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportAnalyticsCsv}
                  className="w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Analytics Report (.csv)
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      KPIs, status mix, top stack &amp; progress
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={projects.length === 0}
                  onClick={handleExportProjectsCsv}
                  className="w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 mt-0.5 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Projects Directory (.csv)
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Full details, links &amp; dates for all projects
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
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
