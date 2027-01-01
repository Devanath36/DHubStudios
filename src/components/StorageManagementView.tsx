import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Database,
  FileText,
  FolderOpen,
  HardDrive,
  Trash2,
} from 'lucide-react';
import { Attachment, Idea, LIMITS, NavSection, Project, TrashRecord } from '../types';
import { formatBytes } from '../utils/validation';
import {
  RESOURCE_CATEGORY_LABELS,
  ResourceCategory,
  classifyResourceCategory,
} from '../utils/resourceOrganization';
import {
  StorageBackendStatus,
  checkStorageBackendStatus,
  getCachedStorageBackendStatus,
} from '../services/storageService';
import { StudioSceneRecord } from '../types/studio';

interface StorageManagementViewProps {
  projects: Project[];
  ideas: Idea[];
  attachments: Attachment[];
  trashItems: TrashRecord[];
  studioScenes: StudioSceneRecord[];
  onNavigate: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
}

export const StorageManagementView: React.FC<StorageManagementViewProps> = ({
  projects,
  ideas,
  attachments,
  trashItems,
  studioScenes,
  onNavigate,
  onSelectProject,
}) => {
  const [backendStatus, setBackendStatus] = useState<StorageBackendStatus | null>(
    () => getCachedStorageBackendStatus()
  );

  useEffect(() => {
    let active = true;
    void checkStorageBackendStatus().then((status) => {
      if (active) setBackendStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const totalBytes = attachments.reduce((sum, a) => sum + (a.fileSize || 0), 0);
    const byCategory = new Map<ResourceCategory, { count: number; bytes: number }>();
    const byProject = new Map<string, { title: string; count: number; bytes: number }>();

    for (const att of attachments) {
      const cat = classifyResourceCategory(att);
      const prev = byCategory.get(cat) ?? { count: 0, bytes: 0 };
      byCategory.set(cat, { count: prev.count + 1, bytes: prev.bytes + (att.fileSize || 0) });

      if (att.parentType === 'project') {
        const proj = projects.find((p) => p.id === att.parentId);
        if (proj) {
          const pp = byProject.get(proj.id) ?? { title: proj.title, count: 0, bytes: 0 };
          byProject.set(proj.id, {
            title: proj.title,
            count: pp.count + 1,
            bytes: pp.bytes + (att.fileSize || 0),
          });
        }
      }
    }

    const categoryRows = Array.from(byCategory.entries())
      .map(([cat, info]) => ({ cat, ...info }))
      .sort((a, b) => b.bytes - a.bytes);

    const projectRows = Array.from(byProject.entries())
      .map(([id, info]) => ({ id, ...info }))
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 8);

    const largestFiles = [...attachments]
      .sort((a, b) => (b.fileSize || 0) - (a.fileSize || 0))
      .slice(0, 6);

    return { totalBytes, categoryRows, projectRows, largestFiles };
  }, [attachments, projects]);

  const storageCapBytes = 5 * 1024 * 1024 * 1024; // 5 GB visual reference gauge
  const usagePercent = Math.min(100, (stats.totalBytes / storageCapBytes) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-[#F5F7F6]">
            Storage Management
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#929E98] mt-1">
            Real-time storage footprint across workspace files, project records, and 3D Studio scenes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('resources_files')}
          className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] rounded-xl transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FolderOpen className="w-4 h-4" />
          Manage Files
        </button>
      </div>

      {backendStatus && !backendStatus.bucketProvisioned && (
        <div className="dh-card rounded-2xl p-4 border-amber-500/30 bg-amber-500/[0.06] flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 dark:text-amber-100/90 space-y-1">
            <p className="font-semibold text-slate-900 dark:text-amber-200">
              Active backend: Cloud Firestore Chunked Storage (up to {LIMITS.FIRESTORE_STORAGE_MAX_LABEL} per file)
            </p>
            <p className="text-slate-600 dark:text-[#929E98]">
              Bucket <span className="font-mono">{backendStatus.bucketName}</span> is not provisioned yet for project{' '}
              <span className="font-mono">{backendStatus.projectId}</span>. Uploads up to {LIMITS.FIRESTORE_STORAGE_MAX_LABEL} persist
              normally via Firestore. Enable Firebase Cloud Storage on the Blaze plan and deploy{' '}
              <span className="font-mono">storage.rules</span> to support direct resumable uploads up to {LIMITS.MAX_FILE_SIZE_LABEL}.
            </p>
          </div>
        </div>
      )}

      {/* Primary Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="dh-card rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#929E98]">
            <HardDrive className="w-4 h-4 text-[#00825A] dark:text-[#00D995]" />
            Total Used Storage
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5F7F6]">
            {formatBytes(stats.totalBytes)}
          </p>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
            <div
              style={{ width: `${Math.max(stats.totalBytes > 0 ? 2 : 0, usagePercent)}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#00D995] to-[#00BFA5]"
            />
          </div>
          <p className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#929E98]">
            {usagePercent.toFixed(1)}% of 5 GB reference tier
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('resources_files')}
          className="dh-card dh-card-interactive rounded-2xl p-5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#929E98]">
            <FileText className="w-4 h-4 text-[#00BFA5]" />
            Stored Files
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5F7F6]">
            {attachments.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-[#929E98]">
            Linked across {projects.length} projects &amp; {ideas.length} ideas
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('studio_3d')}
          className="dh-card dh-card-interactive rounded-2xl p-5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#929E98]">
            <Box className="w-4 h-4 text-teal-400" />
            3D Studio Scenes
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5F7F6]">
            {studioScenes.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-[#929E98]">
            Saved in Cloud Firestore
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trash')}
          className="dh-card dh-card-interactive rounded-2xl p-5 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#929E98]">
            <Trash2 className="w-4 h-4 text-amber-400" />
            Trash Archive
          </div>
          <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-[#F5F7F6]">
            {trashItems.length}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-[#929E98]">
            Recoverable deleted records
          </p>
        </button>
      </div>

      {/* Category Breakdown & Largest Files */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="dh-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#00825A] dark:text-[#00D995]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
              Usage by Category
            </h2>
          </div>
          {stats.categoryRows.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#929E98] py-4">
              No uploaded files recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.categoryRows.map(({ cat, count, bytes }) => {
                const share = stats.totalBytes > 0 ? (bytes / stats.totalBytes) * 100 : 0;
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-slate-900 dark:text-[#F5F7F6]">
                        {RESOURCE_CATEGORY_LABELS[cat]}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-[#929E98]">
                        {count} · {formatBytes(bytes)} ({Math.round(share)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                      <div
                        style={{ width: `${Math.max(2, share)}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#00D995] to-[#00BFA5]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="dh-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
              Storage by Project
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('projects_all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00825A] dark:text-[#00D995] hover:underline cursor-pointer"
            >
              View Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {stats.projectRows.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#929E98] py-4">
              Projects with attached files will appear here with their live storage totals.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {stats.projectRows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(row.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-[#00825A] dark:hover:text-[#00D995] transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-[#F5F7F6] truncate">
                      {row.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#929E98] shrink-0">
                      {row.count} {row.count === 1 ? 'file' : 'files'} · {formatBytes(row.bytes)}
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
