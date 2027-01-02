import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Box,
  Code2,
  Download,
  ExternalLink,
  Eye,
  File as FileIcon,
  FileText,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Attachment,
  Idea,
  LIMITS,
  ParentType,
  Project,
  UploadProgressItem,
} from '../types';
import {
  formatBytes,
  formatDate,
  getTimestampMs,
  isPreviewableMime,
} from '../utils/validation';
import {
  DEFAULT_VIRTUAL_FOLDERS,
  RESOURCE_CATEGORY_LABELS,
  ResourceCategory,
  ResourceMetaMap,
  classifyResourceCategory,
  getResourceDisplayName,
  getResourceFolder,
  getResourceKindMatchesMode,
  loadResourceMetaMap,
  saveResourceMetaMap,
} from '../utils/resourceOrganization';
import {
  StorageBackendStatus,
  checkStorageBackendStatus,
  fetchAttachmentBlob,
  getCachedStorageBackendStatus,
} from '../services/storageService';
import { StorageStatusPanel } from './StorageStatusPanel';
import { UploadProgressList } from './UploadProgressList';
import { ConfirmDialog } from './ConfirmDialog';

export type ResourcesHubMode =
  | 'docs'
  | 'library'
  | 'references'
  | 'files'
  | 'downloads';

const MODE_COPY: Record<
  ResourcesHubMode,
  { title: string; subtitle: string; emptyTitle: string; emptyBody: string }
> = {
  docs: {
    title: 'Documentation',
    subtitle:
      'Project manuals, Markdown specs, PDFs, and written documentation stored securely in your workspace.',
    emptyTitle: 'No documentation files yet',
    emptyBody:
      'Upload Markdown notes, DOCX specs, or PDF documentation linked to any project or idea.',
  },
  library: {
    title: 'Research Library',
    subtitle:
      'Papers, study reports, PDFs, datasets, and analysis materials organized across your projects.',
    emptyTitle: 'Your research library is empty',
    emptyBody:
      'Add PDFs, CSV datasets, or research reports to build your personal knowledge base.',
  },
  references: {
    title: 'Technical References',
    subtitle:
      'Source code snippets, API specs, configuration files, and architecture references.',
    emptyTitle: 'No technical references yet',
    emptyBody:
      'Upload source code, JSON/YAML schemas, or API reference guides for quick access.',
  },
  files: {
    title: 'Files & Assets',
    subtitle:
      'Unified private storage for documents, media, source code, ZIP archives, and 3D assets.',
    emptyTitle: 'No files uploaded yet',
    emptyBody:
      'Drag and drop files here or click Upload Resource to store materials securely in your workspace.',
  },
  downloads: {
    title: 'Downloads',
    subtitle:
      'Quick download center for every file, archive, PDF, and creative asset in D Hub Studio.',
    emptyTitle: 'Nothing ready to download',
    emptyBody:
      'Upload files to any project or idea and they will appear here for instant retrieval.',
  },
};

const MAX_INLINE_TEXT_PREVIEW_BYTES = 2 * 1024 * 1024;

interface ResourcesHubViewProps {
  mode: ResourcesHubMode;
  ownerId: string;
  projects: Project[];
  ideas: Idea[];
  attachments: Attachment[];
  uploadProgress: UploadProgressItem[];
  onUploadToParent: (
    parentType: ParentType,
    parentId: string,
    files: File[]
  ) => Promise<void>;
  onDeleteAttachment: (attachment: Attachment) => Promise<void>;
  onOpenProject: (projectId: string) => void;
  onOpenIdea: (ideaId: string) => void;
  onCreateProject: () => void;
  onPauseUpload?: (fileKey: string) => void;
  onResumeUpload?: (fileKey: string) => void;
  onCancelUpload?: (fileKey: string) => void;
  onRetryUpload?: (fileKey: string) => void;
  onDismissUpload?: (fileKey: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const ResourcesHubView: React.FC<ResourcesHubViewProps> = ({
  mode,
  ownerId,
  projects,
  ideas,
  attachments,
  uploadProgress,
  onUploadToParent,
  onDeleteAttachment,
  onOpenProject,
  onOpenIdea,
  onCreateProject,
  onPauseUpload,
  onResumeUpload,
  onCancelUpload,
  onRetryUpload,
  onDismissUpload,
  onSuccess,
  onError,
}) => {
  const copy = MODE_COPY[mode];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [metaMap, setMetaMap] = useState<ResourceMetaMap>(() =>
    loadResourceMetaMap()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ResourceCategory | 'all'>('all');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [isDragging, setIsDragging] = useState(false);

  const [uploadTarget, setUploadTarget] = useState<string>(() => {
    if (projects.length > 0) return `project:${projects[0].id}`;
    if (ideas.length > 0) return `idea:${ideas[0].id}`;
    return '';
  });
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<StorageBackendStatus | null>(
    () => getCachedStorageBackendStatus()
  );
  const [checkingStatus, setCheckingStatus] = useState(false);

  const refreshStorageStatus = async (force = true) => {
    setCheckingStatus(true);
    try {
      const status = await checkStorageBackendStatus(force);
      setBackendStatus(status);
    } finally {
      setCheckingStatus(false);
    }
  };

  useEffect(() => {
    let active = true;
    setCheckingStatus(true);
    void checkStorageBackendStatus().then((status) => {
      if (active) {
        setBackendStatus(status);
        setCheckingStatus(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const [renameTarget, setRenameTarget] = useState<Attachment | null>(null);
  const [renameNameDraft, setRenameNameDraft] = useState('');
  const [renameFolderDraft, setRenameFolderDraft] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Attachment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [previewData, setPreviewData] = useState<{
    attachment: Attachment;
    displayName: string;
    kind: 'image' | 'pdf' | 'text';
    url?: string;
    isObjectUrl?: boolean;
    textContent?: string;
  } | null>(null);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const ideaMap = useMemo(() => {
    const map = new Map<string, Idea>();
    for (const i of ideas) map.set(i.id, i);
    return map;
  }, [ideas]);

  const modeAttachments = useMemo(
    () => attachments.filter((att) => getResourceKindMatchesMode(att, mode)),
    [attachments, mode]
  );

  const folders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const att of modeAttachments) {
      const f = getResourceFolder(att, metaMap);
      counts.set(f, (counts.get(f) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [modeAttachments, metaMap]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return modeAttachments
      .filter((att) => {
        if (categoryFilter !== 'all' && classifyResourceCategory(att) !== categoryFilter) {
          return false;
        }
        if (folderFilter !== 'all' && getResourceFolder(att, metaMap) !== folderFilter) {
          return false;
        }
        if (projectFilter !== 'all') {
          if (projectFilter === 'standalone') {
            if (att.parentType !== 'standalone') return false;
          } else if (att.parentType !== 'project' || att.parentId !== projectFilter) {
            return false;
          }
        }
        if (q) {
          const disp = getResourceDisplayName(att, metaMap).toLowerCase();
          const folder = getResourceFolder(att, metaMap).toLowerCase();
          const parentTitle = (
            att.parentType === 'project'
              ? projectMap.get(att.parentId)?.title
              : ideaMap.get(att.parentId)?.title
          )?.toLowerCase() ?? '';
          return (
            disp.includes(q) ||
            att.fileName.toLowerCase().includes(q) ||
            folder.includes(q) ||
            parentTitle.includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
  }, [modeAttachments, categoryFilter, folderFilter, projectFilter, searchQuery, metaMap, projectMap, ideaMap]);

  const totalStorageBytes = useMemo(
    () => modeAttachments.reduce((sum, a) => sum + (a.fileSize || 0), 0),
    [modeAttachments]
  );

  const resolveUploadParent = (): { type: ParentType; id: string } => {
    if (uploadTarget === 'standalone') {
      return { type: 'standalone', id: '' };
    }
    if (uploadTarget.includes(':')) {
      const [type, id] = uploadTarget.split(':');
      if ((type === 'project' && projectMap.has(id)) || (type === 'idea' && ideaMap.has(id))) {
        return { type: type as ParentType, id };
      }
    }
    if (projects.length > 0) return { type: 'project', id: projects[0].id };
    if (ideas.length > 0) return { type: 'idea', id: ideas[0].id };
    return { type: 'standalone', id: '' };
  };

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const parent = resolveUploadParent();
    setUploading(true);
    try {
      await onUploadToParent(parent.type, parent.id, files);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (attachment: Attachment) => {
    setBusyId(attachment.id);
    try {
      const { blob, directUrl } = await fetchAttachmentBlob(ownerId, attachment);
      const displayName = getResourceDisplayName(attachment, metaMap);
      if (directUrl) {
        const link = document.createElement('a');
        link.href = directUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = displayName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        onSuccess(`Downloading "${displayName}".`);
        return;
      }
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = displayName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        onSuccess(`Downloaded "${displayName}".`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to download file.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePreview = async (attachment: Attachment) => {
    const kind = isPreviewableMime(attachment.mimeType, attachment.fileName);
    if (!kind || (kind === 'text' && attachment.fileSize > MAX_INLINE_TEXT_PREVIEW_BYTES)) {
      await handleDownload(attachment);
      return;
    }
    const displayName = getResourceDisplayName(attachment, metaMap);
    setBusyId(attachment.id);
    try {
      const { blob, directUrl } = await fetchAttachmentBlob(ownerId, attachment);
      if (directUrl) {
        if (kind === 'text') {
          const resp = await fetch(directUrl);
          const textContent = await resp.text();
          setPreviewData({ attachment, displayName, kind, textContent });
        } else {
          setPreviewData({ attachment, displayName, kind, url: directUrl, isObjectUrl: false });
        }
        return;
      }
      if (blob) {
        if (kind === 'text') {
          const textContent = await blob.text();
          setPreviewData({ attachment, displayName, kind, textContent });
        } else {
          const url = URL.createObjectURL(blob);
          setPreviewData({ attachment, displayName, kind, url, isObjectUrl: true });
        }
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to open file preview.');
    } finally {
      setBusyId(null);
    }
  };

  const closePreview = () => {
    if (previewData?.url && previewData.isObjectUrl) {
      URL.revokeObjectURL(previewData.url);
    }
    setPreviewData(null);
  };

  const openRenameModal = (attachment: Attachment) => {
    setRenameTarget(attachment);
    setRenameNameDraft(getResourceDisplayName(attachment, metaMap));
    setRenameFolderDraft(getResourceFolder(attachment, metaMap));
  };

  const saveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const cleanName = renameNameDraft.trim().slice(0, 180) || renameTarget.fileName;
    const cleanFolder = renameFolderDraft.trim().slice(0, 48);
    const next: ResourceMetaMap = {
      ...metaMap,
      [renameTarget.id]: {
        displayName: cleanName,
        folder: cleanFolder || undefined,
      },
    };
    setMetaMap(next);
    saveResourceMetaMap(next);
    setRenameTarget(null);
    onSuccess(`Updated organization for "${cleanName}".`);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDeleteAttachment(deleteTarget);
      if (metaMap[deleteTarget.id]) {
        const next = { ...metaMap };
        delete next[deleteTarget.id];
        setMetaMap(next);
        saveResourceMetaMap(next);
      }
      setDeleteTarget(null);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete resource.');
    } finally {
      setDeleting(false);
    }
  };

  const renderCategoryIcon = (cat: ResourceCategory) => {
    switch (cat) {
      case 'images':
        return <ImageIcon className="w-4 h-4 text-[#009F70] dark:text-[#00D995]" />;
      case 'videos':
        return <Film className="w-4 h-4 text-sky-700 dark:text-sky-400" />;
      case 'code':
        return <Code2 className="w-4 h-4 text-[#008A77] dark:text-[#00BFA5]" />;
      case 'archives':
        return <Archive className="w-4 h-4 text-amber-700 dark:text-amber-400" />;
      case 'models_3d':
        return <Box className="w-4 h-4 text-teal-700 dark:text-teal-300" />;
      case 'pdfs':
      case 'documentation':
        return <FileText className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />;
      case 'research':
        return <BookOpen className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />;
      default:
        return <FileIcon className="w-4 h-4 text-[#526158] dark:text-[#A0ADA6]" />;
    }
  };

  const hasTargets = projects.length > 0 || ideas.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 dark:text-[#F5F7F6]">
            {copy.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#929E98] mt-1 max-w-2xl">
            {copy.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-[#929E98] px-3 py-2 rounded-xl bg-white/70 dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.07]">
            <HardDrive className="w-3.5 h-3.5 text-[#00825A] dark:text-[#00D995]" />
            {modeAttachments.length} {modeAttachments.length === 1 ? 'file' : 'files'} · {formatBytes(totalStorageBytes)}
          </span>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const selected = Array.from(e.target.files ?? []);
              e.target.value = '';
              void handleUploadFiles(selected);
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(0,217,149,0.2)]"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            Upload File
          </button>
          {!hasTargets && (
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-2 px-3.5 min-h-[42px] text-xs font-medium text-slate-700 dark:text-[#F5F7F6] bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.1] hover:border-[#00D995]/40 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-4 h-4" />
              New Project
            </button>
          )}
        </div>
      </div>

      {/* Accurate Storage Connection Status */}
      <StorageStatusPanel
        status={backendStatus}
        usedBytes={totalStorageBytes}
        fileCount={modeAttachments.length}
        checking={checkingStatus}
        onRefresh={() => void refreshStorageStatus(true)}
      />

      {/* Drag & Drop Upload Zone */}
      {mode !== 'downloads' && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = Array.from(e.dataTransfer.files ?? []);
            void handleUploadFiles(dropped);
          }}
          className={`dh-glass rounded-2xl p-4 sm:p-5 border-dashed border transition-colors ${
            isDragging
              ? 'border-[#00D995] bg-[#00D995]/[0.08]'
              : 'border-slate-300 dark:border-white/[0.12]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#00D995]/10 text-[#00825A] dark:text-[#00D995] flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6]">
                  {isDragging
                    ? 'Drop files to upload to Firebase Storage'
                    : backendStatus?.bucketProvisioned
                      ? `Drag & drop files to Firebase Storage (up to ${LIMITS.MAX_FILE_SIZE_LABEL})`
                      : 'Drag & drop files to Firebase Storage'}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#929E98] truncate">
                  {backendStatus?.bucketProvisioned
                    ? `Maximum ${LIMITS.MAX_FILE_SIZE_LABEL} per file · Resumable uploads with progress, pause, cancel, and retry.`
                    : `Firebase Storage bucket setup required before uploading · Target limit: ${LIMITS.MAX_FILE_SIZE_LABEL} per file.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="dh-upload-target" className="sr-only">
                Target project or idea
              </label>
              <select
                id="dh-upload-target"
                value={uploadTarget}
                onChange={(e) => setUploadTarget(e.target.value)}
                className="min-h-[38px] max-w-[220px] px-3 text-xs font-medium bg-white dark:bg-[#101613] text-slate-900 dark:text-[#F5F7F6] border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D995]/40"
              >
                <option value="standalone">Unassigned / Uploaded Files</option>
                {projects.length > 0 && (
                  <optgroup label="Projects">
                    {projects.map((p) => (
                      <option key={p.id} value={`project:${p.id}`}>
                        {p.title}
                      </option>
                    ))}
                  </optgroup>
                )}
                {ideas.length > 0 && (
                  <optgroup label="Ideas">
                    {ideas.map((i) => (
                      <option key={i.id} value={`idea:${i.id}`}>
                        {i.title}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Active Upload Progress */}
      {uploadProgress.length > 0 && (
        <UploadProgressList
          items={uploadProgress}
          onPause={onPauseUpload}
          onResume={onResumeUpload}
          onCancel={onCancelUpload}
          onRetry={onRetryUpload}
          onDismiss={onDismissUpload}
        />
      )}

      {/* Folders Strip */}
      {folders.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFolderFilter('all')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              folderFilter === 'all'
                ? 'bg-[#00D995]/15 text-[#00734F] dark:text-[#00D995] border border-[#00D995]/30'
                : 'bg-white dark:bg-[#141D19] text-slate-600 dark:text-[#929E98] border border-slate-200 dark:border-white/[0.07] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            All Folders · {modeAttachments.length}
          </button>
          {folders.map(([folderName, count]) => (
            <button
              key={folderName}
              type="button"
              onClick={() => setFolderFilter(folderName)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                folderFilter === folderName
                  ? 'bg-[#00D995]/15 text-[#00734F] dark:text-[#00D995] border border-[#00D995]/30 font-semibold'
                  : 'bg-white dark:bg-[#141D19] text-slate-600 dark:text-[#929E98] border border-slate-200 dark:border-white/[0.07] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              {folderName} · {count}
            </button>
          ))}
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-[#929E98] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files, folders, or linked projects..."
            className="w-full min-h-[42px] pl-10 pr-4 text-sm bg-white dark:bg-[#101613] text-[#17231D] dark:text-[#F5F7F6] placeholder:text-[#718078] dark:placeholder:text-[#84928B] border border-[#DCE5DF] dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#009F70]/25 dark:focus:ring-[#00D995]/35"
          />
        </div>
        <select
          aria-label="Filter by file category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as ResourceCategory | 'all')}
          className="min-h-[42px] px-3 text-xs font-medium bg-white dark:bg-[#101613] text-slate-700 dark:text-[#F5F7F6] border border-slate-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D995]/35"
        >
          <option value="all">All Categories</option>
          {(Object.keys(RESOURCE_CATEGORY_LABELS) as ResourceCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {RESOURCE_CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="min-h-[42px] px-3 text-xs font-medium bg-white dark:bg-[#101613] text-slate-700 dark:text-[#F5F7F6] border border-slate-200 dark:border-white/[0.08] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D995]/35 max-w-full sm:max-w-[200px]"
        >
          <option value="all">All Projects</option>
          <option value="standalone">Unassigned / Uploaded Files</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      {/* Resource List / Empty State */}
      {filtered.length === 0 ? (
        <div className="dh-card rounded-2xl p-10 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-[#00D995]/10 text-[#00825A] dark:text-[#00D995] flex items-center justify-center mb-3">
            <FolderOpen className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F5F7F6]">
            {modeAttachments.length === 0 ? copy.emptyTitle : 'No matching resources'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#929E98] mt-1 max-w-md">
            {modeAttachments.length === 0
              ? copy.emptyBody
              : 'Try adjusting your search query, folder selection, or category filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filtered.map((att) => {
            const cat = classifyResourceCategory(att);
            const displayName = getResourceDisplayName(att, metaMap);
            const folder = getResourceFolder(att, metaMap);
            const parentProj =
              att.parentType === 'project' ? projectMap.get(att.parentId) : undefined;
            const parentIdea =
              att.parentType === 'idea' ? ideaMap.get(att.parentId) : undefined;
            const previewable = Boolean(
              isPreviewableMime(att.mimeType, att.fileName)
            );
            const isBusy = busyId === att.id;

            return (
              <div
                key={att.id}
                className="dh-card dh-card-interactive rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.06] flex items-center justify-center shrink-0">
                    {renderCategoryIcon(cat)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F6] truncate"
                      title={displayName}
                    >
                      {displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#929E98] mt-0.5 font-mono tabular-nums truncate">
                      {formatBytes(att.fileSize)} · {formatDate(att.createdAt)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#929E98] mt-1 truncate">
                      <span>{folder}</span>
                      {att.parentType === 'standalone' ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-amber-600 dark:text-amber-300 font-medium">
                            Unassigned upload
                          </span>
                        </>
                      ) : (parentProj || parentIdea) ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <button
                            type="button"
                            onClick={() =>
                              parentProj
                                ? onOpenProject(parentProj.id)
                                : parentIdea && onOpenIdea(parentIdea.id)
                            }
                            className="text-[#00825A] dark:text-[#00D995] hover:underline cursor-pointer"
                          >
                            {parentProj?.title || parentIdea?.title}
                          </button>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 pt-2.5 border-t border-slate-100 dark:border-white/[0.06]">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-[#929E98] truncate">
                    {RESOURCE_CATEGORY_LABELS[cat]}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {previewable && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePreview(att)}
                        title="Preview resource"
                        aria-label={`Preview ${displayName}`}
                        className="p-2 rounded-lg text-slate-500 dark:text-[#929E98] hover:text-[#00825A] dark:hover:text-[#00D995] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDownload(att)}
                      title="Download resource"
                      aria-label={`Download ${displayName}`}
                      className="p-2 rounded-lg text-slate-500 dark:text-[#929E98] hover:text-[#00825A] dark:hover:text-[#00D995] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openRenameModal(att)}
                      title="Rename or move folder"
                      aria-label={`Rename ${displayName}`}
                      className="p-2 rounded-lg text-slate-500 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(att)}
                      title="Delete resource"
                      aria-label={`Delete ${displayName}`}
                      className="p-2 rounded-lg text-slate-500 dark:text-[#929E98] hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename / Folder Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setRenameTarget(null)}
        >
          <form
            onSubmit={saveRename}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.1] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F7F6]">
                Organize Resource
              </h2>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-[#929E98]">
                Display Name
              </label>
              <input
                type="text"
                value={renameNameDraft}
                onChange={(e) => setRenameNameDraft(e.target.value)}
                required
                maxLength={180}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#101613] text-slate-900 dark:text-[#F5F7F6] border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D995]/40"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600 dark:text-[#929E98]">
                Folder
              </label>
              <input
                type="text"
                list="dh-folder-suggestions"
                value={renameFolderDraft}
                onChange={(e) => setRenameFolderDraft(e.target.value)}
                maxLength={48}
                placeholder="e.g. Documentation, Research, Releases"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-[#101613] text-slate-900 dark:text-[#F5F7F6] border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00D995]/40"
              />
              <datalist id="dh-folder-suggestions">
                {DEFAULT_VIRTUAL_FOLDERS.map((f) => (
                  <option key={f} value={f} />
                ))}
              </datalist>
              <p className="text-[11px] text-slate-500 dark:text-[#929E98]">
                Organization labels are saved locally without altering private Firebase Storage paths.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-[#929E98] hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] rounded-xl cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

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
                {previewData.displayName}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                {previewData.url && (
                  <a
                    href={previewData.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-[#F5F7F6] bg-slate-100 dark:bg-white/[0.07] rounded-lg hover:opacity-90"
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
                  alt={previewData.displayName}
                  className="max-h-[72dvh] mx-auto rounded-lg object-contain"
                />
              )}
              {previewData.kind === 'pdf' && previewData.url && (
                <iframe
                  src={previewData.url}
                  title={previewData.displayName}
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

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Resource"
        description={
          deleteTarget
            ? `Permanently delete "${getResourceDisplayName(deleteTarget, metaMap)}" from workspace storage? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
};
