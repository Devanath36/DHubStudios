import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CalendarRange,
  Download,
  ExternalLink,
  Filter,
  FolderKanban,
  LayoutGrid,
  List,
  Paperclip,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  Attachment,
  Project,
  ProjectStatus,
} from '../types';
import {
  PROJECT_STATUS_OPTIONS,
  STATUS_META,
  formatDate,
  getDisplayProgress,
  getTimestampMs,
} from '../utils/validation';
import { exportProjectsCsv } from '../utils/exportUtils';
import { getProjectAccentCoverGradient } from '../utils/resourceOrganization';
import { StatusIndicator } from './StatusIndicator';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';

type ProjectSortMode =
  | 'newest'
  | 'oldest'
  | 'updated_desc'
  | 'title_asc'
  | 'progress_desc';

type ProjectAttributeCategory =
  | ''
  | 'has_live'
  | 'has_github'
  | 'has_attachments'
  | 'from_idea'
  | 'has_deadline';

type ProjectViewMode = 'grid' | 'list';

const ATTRIBUTE_CATEGORY_LABELS: Record<Exclude<ProjectAttributeCategory, ''>, string> = {
  has_live: 'With Live Demo',
  has_github: 'With GitHub Repo',
  has_attachments: 'With Attachments',
  from_idea: 'From Converted Idea',
  has_deadline: 'With Target Deadline',
};

interface ProjectsListViewProps {
  title: string;
  subtitle: string;
  projects: Project[];
  attachments: Attachment[];
  fixedStatusFilter?: ProjectStatus;
  initialTechFilter?: string;
  onClearInitialTechFilter?: () => void;
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onAddProject: (defaultStatus?: ProjectStatus) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => Promise<void>;
  onViewTimeline?: () => void;
}

export const ProjectsListView: React.FC<ProjectsListViewProps> = ({
  title,
  subtitle,
  projects,
  attachments,
  fixedStatusFilter,
  initialTechFilter = '',
  onClearInitialTechFilter,
  loading,
  onSelectProject,
  onAddProject,
  onQuickStatusChange,
  onViewTimeline,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ProjectAttributeCategory>('');
  const [techFilter, setTechFilter] = useState<string>(initialTechFilter);
  const [sortMode, setSortMode] = useState<ProjectSortMode>('updated_desc');
  const [viewMode, setViewMode] = useState<ProjectViewMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('dh_studio_projects_view');
      if (saved === 'grid' || saved === 'list') return saved;
    }
    return 'grid';
  });
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    setTechFilter(initialTechFilter);
  }, [initialTechFilter]);

  useEffect(() => {
    try {
      window.localStorage.setItem('dh_studio_projects_view', viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const effectiveStatus = fixedStatusFilter ?? statusFilter;

  const categoryDropdownValue = categoryFilter
    ? `attr:${categoryFilter}`
    : !fixedStatusFilter && statusFilter !== 'all'
      ? `status:${statusFilter}`
      : '';

  const handleCategoryChange = (value: string) => {
    if (!value) {
      setCategoryFilter('');
      if (!fixedStatusFilter) setStatusFilter('all');
      return;
    }
    if (value.startsWith('status:')) {
      const nextStatus = value.slice('status:'.length) as ProjectStatus;
      setCategoryFilter('');
      setStatusFilter(nextStatus);
      return;
    }
    if (value.startsWith('attr:')) {
      const nextAttr = value.slice('attr:'.length) as Exclude<ProjectAttributeCategory, ''>;
      setCategoryFilter(nextAttr);
      return;
    }
  };

  const availableTechOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      for (const item of p.technologies) {
        if (item.trim() && !map.has(item.trim().toLowerCase())) {
          map.set(item.trim().toLowerCase(), item.trim());
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const attachmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of attachments) {
      if (att.parentType === 'project') {
        map.set(att.parentId, (map.get(att.parentId) ?? 0) + 1);
      }
    }
    return map;
  }, [attachments]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tf = techFilter.trim().toLowerCase();

    return projects
      .filter((proj) => {
        if (effectiveStatus !== 'all' && proj.status !== effectiveStatus) {
          return false;
        }
        if (
          tf &&
          !proj.technologies.some((t) => t.trim().toLowerCase() === tf)
        ) {
          return false;
        }
        if (categoryFilter === 'has_live' && !proj.deploymentUrl) {
          return false;
        }
        if (categoryFilter === 'has_github' && !proj.githubUrl) {
          return false;
        }
        if (
          categoryFilter === 'has_attachments' &&
          (attachmentCounts.get(proj.id) ?? 0) === 0
        ) {
          return false;
        }
        if (categoryFilter === 'from_idea' && !proj.sourceIdeaId) {
          return false;
        }
        if (categoryFilter === 'has_deadline' && !proj.expectedCompletionDate) {
          return false;
        }
        if (q) {
          const inTitle = proj.title.toLowerCase().includes(q);
          const inDesc = proj.description.toLowerCase().includes(q);
          const inProblem = proj.problemStatement.toLowerCase().includes(q);
          const inTech = proj.technologies.some((t) =>
            t.toLowerCase().includes(q)
          );
          return inTitle || inDesc || inProblem || inTech;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'progress_desc') {
          const diff = getDisplayProgress(b) - getDisplayProgress(a);
          if (diff !== 0) return diff;
          return getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt);
        }
        if (sortMode === 'title_asc') {
          return a.title.localeCompare(b.title);
        }
        if (sortMode === 'updated_desc') {
          return (
            getTimestampMs(b.updatedAt ?? b.createdAt) -
            getTimestampMs(a.updatedAt ?? a.createdAt)
          );
        }
        const msA = getTimestampMs(a.createdAt);
        const msB = getTimestampMs(b.createdAt);
        return sortMode === 'newest' ? msB - msA : msA - msB;
      });
  }, [
    projects,
    effectiveStatus,
    categoryFilter,
    attachmentCounts,
    techFilter,
    searchQuery,
    sortMode,
  ]);

  const handleStatusSelect = async (
    e: React.ChangeEvent<HTMLSelectElement>,
    projectId: string
  ) => {
    e.stopPropagation();
    const nextStatus = e.target.value as ProjectStatus;
    setUpdatingId(projectId);
    try {
      await onQuickStatusChange(projectId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#17231D] dark:text-[#F5F7F6] tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-[#526158] dark:text-[#A0ADA6] mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {filteredProjects.length > 0 && (
            <button
              type="button"
              onClick={() => exportProjectsCsv(filteredProjects)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-slate-500 dark:text-[#929E98]" />
              Export CSV
            </button>
          )}
          {onViewTimeline && (
            <button
              type="button"
              onClick={onViewTimeline}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarRange className="w-4 h-4 text-slate-500 dark:text-[#929E98]" />
              Timeline
            </button>
          )}
          <button
            type="button"
            onClick={() => onAddProject(fixedStatusFilter)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-bold text-[#051510] bg-[#00D995] rounded-xl hover:bg-[#1ceba8] transition-colors cursor-pointer whitespace-nowrap shadow-[0_8px_24px_-8px_rgba(0,217,149,0.5)]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Add Project
          </button>
        </div>
      </div>

      {/* Search, Filter, Sort & View Toggle Toolbar */}
      <div className="dh-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#718078] dark:text-[#A0ADA6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects by title, problem, or tech..."
              className="w-full min-h-[42px] pl-10 pr-3 py-2 text-sm bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.08] rounded-xl text-[#17231D] dark:text-[#F5F7F6] placeholder:text-[#718078] dark:placeholder:text-[#84928B] focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30 focus:border-[#009F70] dark:focus:border-[#00D995]/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 text-xs font-medium text-[#17231D] dark:text-[#F5F7F6] bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.08] rounded-xl focus-within:ring-2 focus-within:ring-[#009F70]/25 dark:focus-within:ring-[#00D995]/30 transition-colors">
              <Filter className="w-3.5 h-3.5 text-[#526158] dark:text-[#A0ADA6] shrink-0" />
              <select
                aria-label="Filter by category"
                value={categoryDropdownValue}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="bg-transparent text-[#17231D] dark:text-[#F5F7F6] focus:outline-none cursor-pointer"
              >
                <option value="">All Categories</option>
                {!fixedStatusFilter && (
                  <optgroup label="Status">
                    {PROJECT_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={`status:${status}`}>
                        {STATUS_META[status].label}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Attributes">
                  <option value="attr:has_live">With Live Demo</option>
                  <option value="attr:has_github">With GitHub Repo</option>
                  <option value="attr:has_attachments">With Attachments</option>
                  <option value="attr:from_idea">From Converted Idea</option>
                  <option value="attr:has_deadline">With Target Deadline</option>
                </optgroup>
              </select>
            </div>

            <select
              aria-label="Filter by technology"
              value={techFilter}
              onChange={(e) => {
                setTechFilter(e.target.value);
                if (!e.target.value) onClearInitialTechFilter?.();
              }}
              className="min-h-[42px] px-3 py-2 text-xs font-medium bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.08] rounded-xl text-[#17231D] dark:text-[#F5F7F6] focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30 cursor-pointer max-w-[170px]"
            >
              <option value="">All Tech</option>
              {availableTechOptions.map((tech) => (
                <option key={tech} value={tech}>
                  {tech}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 text-xs font-medium text-[#17231D] dark:text-[#F5F7F6] bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.08] rounded-xl focus-within:ring-2 focus-within:ring-[#009F70]/25 dark:focus-within:ring-[#00D995]/30 transition-colors">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#526158] dark:text-[#A0ADA6] shrink-0" />
              <select
                aria-label="Sort projects"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as ProjectSortMode)}
                className="bg-transparent text-[#17231D] dark:text-[#F5F7F6] focus:outline-none cursor-pointer"
              >
                <option value="updated_desc">Recently Updated</option>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="title_asc">Name: A → Z</option>
                <option value="progress_desc">Progress: High → Low</option>
              </select>
            </div>

            {/* Grid / List View Switcher */}
            <div
              className="hidden md:inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.08]"
              role="group"
              aria-label="Project layout view"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Grid view"
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-[#00D995]/15 text-[#00825A] dark:text-[#00D995] shadow-xs'
                    : 'text-slate-500 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="List view"
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-[#00D995]/15 text-[#00825A] dark:text-[#00D995] shadow-xs'
                    : 'text-slate-500 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!fixedStatusFilter && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#101613] border border-slate-200/80 dark:border-white/[0.06] rounded-xl overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-[#141D19] text-slate-900 dark:text-[#00D995] shadow-xs'
                    : 'text-slate-600 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
                }`}
              >
                All ({projects.length})
              </button>
              {PROJECT_STATUS_OPTIONS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-white dark:bg-[#141D19] text-slate-900 dark:text-[#00D995] shadow-xs'
                      : 'text-slate-600 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
                  }`}
                >
                  {STATUS_META[status].label}
                </button>
              ))}
            </div>
          )}

          {(categoryFilter || techFilter) && (
            <div className="flex flex-wrap items-center gap-2">
              {categoryFilter && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#00734F] dark:text-[#00D995] bg-[#00D995]/10 border border-[#00D995]/25 rounded-lg hover:bg-[#00D995]/15 cursor-pointer"
                >
                  {ATTRIBUTE_CATEGORY_LABELS[categoryFilter]}
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {techFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setTechFilter('');
                    onClearInitialTechFilter?.();
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#00734F] dark:text-[#00D995] bg-[#00D995]/10 border border-[#00D995]/25 rounded-lg hover:bg-[#00D995]/15 cursor-pointer"
                >
                  Tech: {techFilter}
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="dh-card rounded-2xl overflow-hidden animate-pulse">
              <div className="h-24 bg-slate-200 dark:bg-white/[0.05]" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-2/3 bg-slate-200 dark:bg-white/[0.08] rounded" />
                <div className="h-3 w-full bg-slate-200 dark:bg-white/[0.06] rounded" />
                <div className="h-3 w-1/2 bg-slate-200 dark:bg-white/[0.06] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="dh-card rounded-2xl p-8 sm:p-14 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#00D995]/10 text-[#00825A] dark:text-[#00D995] flex items-center justify-center mx-auto mb-3">
            <FolderKanban className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
            {searchQuery || effectiveStatus !== 'all' || techFilter || categoryFilter
              ? 'No matching projects found'
              : 'No projects in this view yet'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-[#929E98] mt-1 max-w-md mx-auto">
            {searchQuery || techFilter || categoryFilter
              ? 'Try adjusting your search query or filters.'
              : 'Create a new project or convert a saved idea to start tracking progress here.'}
          </p>
          {searchQuery || techFilter || categoryFilter ? (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('');
                setTechFilter('');
                onClearInitialTechFilter?.();
                if (!fixedStatusFilter) setStatusFilter('all');
              }}
              className="mt-5 inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#F5F7F6] bg-white dark:bg-[#101613] border border-slate-200 dark:border-white/[0.08] rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              Clear filters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAddProject(fixedStatusFilter)}
              className="mt-5 inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-bold text-[#051510] bg-[#00D995] rounded-xl hover:bg-[#1ceba8] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Add Project
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Grid View (always on mobile < md, or when viewMode === 'grid' on desktop) */}
          <div
            className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 ${
              viewMode === 'list' ? 'md:hidden' : ''
            }`}
          >
            {filteredProjects.map((proj) => {
              const attCount = attachmentCounts.get(proj.id) ?? 0;
              const progress = getDisplayProgress(proj);
              const coverStyle = getProjectAccentCoverGradient(proj.id);

              return (
                <article
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProject(proj.id);
                    }
                  }}
                  className="dh-card dh-card-interactive group rounded-2xl overflow-hidden flex flex-col cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#00D995]/50"
                >
                  {/* Visual Emerald Cover Banner */}
                  <div
                    className={`relative h-24 px-4 pt-3.5 pb-3 flex flex-col justify-between overflow-hidden border-b border-[#DCE5DF] dark:border-white/[0.06] ${coverStyle}`}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-30 bg-[radial-gradient(rgba(0,159,112,0.22)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(255,255,255,0.22)_1px,transparent_1px)] [background-size:18px_18px]"
                    />
                    <div className="relative flex items-center justify-between gap-2">
                      <StatusIndicator status={proj.status} compact />
                      <span className="text-[11px] font-mono tabular-nums text-[#17231D]/85 dark:text-white/85 font-semibold">
                        {progress}%
                      </span>
                    </div>
                    <h2 className="relative text-base font-bold text-[#17231D] dark:text-white tracking-tight line-clamp-1 group-hover:text-[#007B56] dark:group-hover:text-[#A4FFE0] transition-colors">
                      {proj.title}
                    </h2>
                  </div>

                  {/* Body */}
                  <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <p className="text-xs text-[#526158] dark:text-[#A0ADA6] line-clamp-2 leading-relaxed">
                        {proj.description || 'No description added yet.'}
                      </p>

                      <CircularMilestoneProgress
                        progress={progress}
                        status={proj.status}
                        milestone={proj.currentMilestone}
                        size="sm"
                        showMilestoneLabel
                        className="w-full"
                      />

                      {proj.technologies.length > 0 && (
                        <p className="text-[11px] font-mono text-[#526158] dark:text-[#A0ADA6] truncate">
                          {proj.technologies.slice(0, 4).join(' · ')}
                          {proj.technologies.length > 4
                            ? ` +${proj.technologies.length - 4}`
                            : ''}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2.5 pt-3 border-t border-[#DCE5DF] dark:border-white/[0.06]">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#A0ADA6]">
                        <span>Created {formatDate(proj.createdAt)}</span>
                        <span>Updated {formatDate(proj.updatedAt ?? proj.createdAt)}</span>
                      </div>

                      <div
                        className="flex items-center justify-between gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Change status for ${proj.title}`}
                          disabled={updatingId === proj.id}
                          value={proj.status}
                          onChange={(e) => handleStatusSelect(e, proj.id)}
                          className="min-h-[34px] text-xs font-medium bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.08] rounded-lg px-2 py-1 text-[#17231D] dark:text-[#F5F7F6] cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30"
                        >
                          {PROJECT_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_META[st].label}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2.5 text-xs text-[#526158] dark:text-[#A0ADA6]">
                          {proj.githubUrl && (
                            <a
                              href={proj.githubUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open GitHub"
                              className="hover:text-[#009F70] dark:hover:text-[#00D995] transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px]">
                            <Paperclip className="w-3 h-3" />
                            {attCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop List View Table (>= md when viewMode === 'list') */}
          {viewMode === 'list' && (
            <div className="hidden md:block dh-card rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE5DF] dark:border-white/[0.06] bg-[#F4F7F5] dark:bg-[#101613]/90 text-xs font-semibold text-[#526158] dark:text-[#A0ADA6]">
                      <th className="py-3.5 px-5">Project</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Progress</th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3.5 px-4 hidden lg:table-cell">
                        Links &amp; Resources
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-right">
                        Created
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap text-right">
                        Updated
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE5DF] dark:divide-white/[0.05]">
                    {filteredProjects.map((proj) => {
                      const attCount = attachmentCounts.get(proj.id) ?? 0;
                      const progress = getDisplayProgress(proj);
                      return (
                        <tr
                          key={proj.id}
                          onClick={() => onSelectProject(proj.id)}
                          className="hover:bg-[#E1F7EE]/55 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                        >
                          <td className="py-4 px-5 max-w-sm">
                            <p className="text-sm font-semibold text-[#17231D] dark:text-[#F5F7F6] truncate">
                              {proj.title}
                            </p>
                            <p className="text-xs text-[#526158] dark:text-[#A0ADA6] mt-0.5 line-clamp-1">
                              {proj.description}
                            </p>
                            {proj.technologies.length > 0 && (
                              <p className="mt-1 text-[11px] font-mono text-[#718078] dark:text-[#A0ADA6]/80 truncate">
                                {proj.technologies.slice(0, 4).join(' · ')}
                                {proj.technologies.length > 4
                                  ? ` +${proj.technologies.length - 4}`
                                  : ''}
                              </p>
                            )}
                          </td>

                          <td className="py-4 px-4 whitespace-nowrap min-w-[170px]">
                            <CircularMilestoneProgress
                              progress={progress}
                              status={proj.status}
                              milestone={proj.currentMilestone}
                              size="sm"
                              showMilestoneLabel
                              className="max-w-[190px]"
                            />
                          </td>

                          <td
                            className="py-4 px-4 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-2">
                              <StatusIndicator status={proj.status} compact />
                              <select
                                aria-label={`Change status for ${proj.title}`}
                                disabled={updatingId === proj.id}
                                value={proj.status}
                                onChange={(e) => handleStatusSelect(e, proj.id)}
                                className="text-xs bg-[#F4F7F5] dark:bg-[#101613] border border-[#DCE5DF] dark:border-white/[0.08] rounded-lg px-2 py-1 text-[#17231D] dark:text-[#F5F7F6] focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/30 cursor-pointer disabled:opacity-50"
                              >
                                {PROJECT_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {STATUS_META[st].label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>

                          <td
                            className="py-4 px-4 hidden lg:table-cell whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-3 text-xs text-[#526158] dark:text-[#A0ADA6]">
                              {proj.githubUrl && (
                                <a
                                  href={proj.githubUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 hover:text-[#009F70] dark:hover:text-[#00D995] transition-colors"
                                >
                                  GitHub
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              {proj.deploymentUrl && (
                                <a
                                  href={proj.deploymentUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 hover:text-[#009F70] dark:hover:text-[#00D995] transition-colors"
                                >
                                  Live
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              {proj.driveUrl && (
                                <a
                                  href={proj.driveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 hover:text-[#009F70] dark:hover:text-[#00D995] transition-colors"
                                >
                                  Drive
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Paperclip className="w-3 h-3" />
                                {attCount}
                              </span>
                            </div>
                          </td>

                          <td className="py-4 px-4 text-right text-xs text-[#718078] dark:text-[#A0ADA6] font-mono tabular-nums whitespace-nowrap">
                            {formatDate(proj.createdAt)}
                          </td>

                          <td className="py-4 px-4 text-right text-xs text-[#718078] dark:text-[#A0ADA6] font-mono tabular-nums whitespace-nowrap">
                            {formatDate(proj.updatedAt ?? proj.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
