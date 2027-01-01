import { Timestamp } from 'firebase/firestore';
import {
  BookmarkCategory,
  LIMITS,
  Project,
  ProjectFormInput,
  ProjectStatus,
  TechCategory,
} from '../types';

export const STATUS_META: Record<
  ProjectStatus,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    barClass: string;
  }
> = {
  completed: {
    label: 'Completed',
    shortLabel: 'Completed',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-50 dark:bg-emerald-950/50',
    borderClass: 'border-emerald-200 dark:border-emerald-800/70',
    barClass: 'bg-emerald-600 dark:bg-emerald-500',
  },
  in_progress: {
    label: 'In Progress',
    shortLabel: 'In Progress',
    textClass: 'text-blue-700 dark:text-blue-300',
    bgClass: 'bg-blue-50 dark:bg-blue-950/50',
    borderClass: 'border-blue-200 dark:border-blue-800/70',
    barClass: 'bg-blue-600 dark:bg-blue-500',
  },
  upcoming: {
    label: 'Upcoming',
    shortLabel: 'Upcoming',
    textClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-50 dark:bg-amber-950/50',
    borderClass: 'border-amber-200 dark:border-amber-800/70',
    barClass: 'bg-amber-500 dark:bg-amber-400',
  },
  archived: {
    label: 'Archived',
    shortLabel: 'Archived',
    textClass: 'text-violet-700 dark:text-violet-300',
    bgClass: 'bg-violet-50 dark:bg-violet-950/50',
    borderClass: 'border-violet-200 dark:border-violet-800/70',
    barClass: 'bg-violet-500 dark:bg-violet-400',
  },
  dropped: {
    label: 'Dropped',
    shortLabel: 'Dropped',
    textClass: 'text-slate-600 dark:text-slate-300',
    bgClass: 'bg-slate-100 dark:bg-slate-800/70',
    borderClass: 'border-slate-300 dark:border-slate-700',
    barClass: 'bg-slate-400 dark:bg-slate-500',
  },
};

export const PROJECT_STATUS_OPTIONS: ProjectStatus[] = [
  'in_progress',
  'upcoming',
  'completed',
  'archived',
  'dropped',
];

export const TECH_CATEGORIES: TechCategory[] = [
  'Frontend',
  'Backend',
  'Programming Languages',
  'Database',
  'Cloud & Deployment',
  'Tools & Platforms',
  'Other',
];

export const NOTE_CATEGORIES: string[] = [
  'General',
  'Architecture',
  'Ideas & Snippets',
  'Debugging',
  'Learning',
  'Meetings & Decisions',
  'Other',
];

export const BOOKMARK_CATEGORIES: BookmarkCategory[] = [
  'GitHub Repositories',
  'Documentation',
  'Tutorials',
  'APIs',
  'Learning Resources',
  'Tools',
  'Other',
];

export function clampProgress(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function getDisplayProgress(
  project: Pick<Project, 'status' | 'progressPercentage'>
): number {
  if (project.status === 'completed') return 100;
  return clampProgress(project.progressPercentage);
}

export const ACCEPTED_FILE_EXTENSIONS =
  '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.json,.csv,.xml,.yaml,.yml,.sql,.png,.jpg,.jpeg,.webp,.gif,.svg,.mp4,.mov,.webm,.mkv,.avi,.mp3,.wav,.zip,.tar,.gz,.tgz,.7z,.rar,.ts,.tsx,.js,.jsx,.py,.java,.c,.cpp,.h,.cs,.go,.rs,.html,.css,.glb,.gltf,.obj,.stl,.fbx';

const ACCEPTED_EXTENSION_SET = new Set(
  ACCEPTED_FILE_EXTENSIONS.split(',').map((ext) => ext.trim().toLowerCase())
);

export function getFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === trimmed.length - 1) return 'FILE';
  return trimmed.slice(lastDot + 1).toUpperCase().slice(0, 10);
}

export function sanitizeUrlInput(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    // Disallow javascript:, data:, vbscript:, etc.
    return '';
  }
  return `https://${trimmed}`;
}

export function validateOptionalHttpUrl(
  raw: string | undefined,
  label: string,
  maxLen: number = LIMITS.URL_MAX
): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    return `${label} must be ${maxLen} characters or fewer.`;
  }
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return `${label} must be a valid http:// or https:// URL.`;
  }
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return `${label} must use http:// or https://.`;
    }
    if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return `${label} does not look like a valid web address.`;
    }
    return null;
  } catch {
    return `${label} is not a valid URL.`;
  }
}

export function validateRequiredHttpUrl(
  raw: string,
  label: string,
  maxLen: number = LIMITS.BOOKMARK_URL_MAX
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return `${label} is required.`;
  }
  return validateOptionalHttpUrl(trimmed, label, maxLen);
}

export function sanitizeStringList(
  items: string[],
  maxItems: number,
  maxLen: number
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const cleaned = item.trim().slice(0, maxLen);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      result.push(cleaned);
    }
    if (result.length >= maxItems) break;
  }
  return result;
}

export function validateFileForUpload(file: File): string | null {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return 'Selected file is missing a filename.';
  }
  const lastDot = trimmedName.lastIndexOf('.');
  if (lastDot > 0 && lastDot < trimmedName.length - 1) {
    const ext = trimmedName.slice(lastDot).toLowerCase();
    if (!ACCEPTED_EXTENSION_SET.has(ext)) {
      return `"${file.name}" (${ext}) is not a supported file type. Supported formats include archives, documents, source code, images, audio, and video.`;
    }
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty (0 bytes) and cannot be uploaded.`;
  }
  if (file.size > LIMITS.MAX_FILE_BYTES) {
    return `"${file.name}" exceeds the ${LIMITS.MAX_FILE_SIZE_LABEL} per-file limit (${formatBytes(file.size)}).`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const kb = 1024;
  const mb = kb * 1024;
  const gb = mb * 1024;
  const tb = gb * 1024;
  if (bytes < kb) return `${Math.round(bytes)} B`;
  if (bytes < mb) return `${(bytes / kb).toFixed(1)} KB`;
  if (bytes < gb) return `${(bytes / mb).toFixed(2)} MB`;
  if (bytes < tb) return `${(bytes / gb).toFixed(2)} GB`;
  return `${(bytes / tb).toFixed(2)} TB`;
}

export function formatDate(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
}

export function formatDateTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

export function getTimestampMs(ts: Timestamp | null | undefined): number {
  if (!ts) return Date.now();
  try {
    return ts.toMillis();
  } catch {
    return 0;
  }
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeOptionalDateInput(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

export function validateOptionalIsoDate(
  raw: string | undefined,
  label: string
): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${label} must be a valid YYYY-MM-DD date.`;
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return `${label} is not a valid calendar date.`;
  }
  return null;
}

export function isValidProjectStatusValue(
  value: unknown
): value is ProjectStatus {
  return (
    typeof value === 'string' &&
    PROJECT_STATUS_OPTIONS.includes(value as ProjectStatus)
  );
}

/**
 * Validates project creation/edit input.
 * Only Project Title, Project Description, and Problem Statement are mandatory.
 * All other fields are optional and produce no errors when empty or omitted.
 */
export function validateProjectFormInput(
  input: ProjectFormInput
): Record<string, string> {
  const nextErrors: Record<string, string> = {};
  const title = (input.title ?? '').trim();
  const description = (input.description ?? '').trim();
  const problemStatement = (input.problemStatement ?? '').trim();

  if (!title) {
    nextErrors.title = 'Project Title is required.';
  } else if (title.length > LIMITS.TITLE_MAX) {
    nextErrors.title = `Title must be ${LIMITS.TITLE_MAX} characters or fewer.`;
  }

  if (!description) {
    nextErrors.description = 'Project Description is required.';
  } else if (description.length > LIMITS.DESCRIPTION_MAX) {
    nextErrors.description = `Description must be ${LIMITS.DESCRIPTION_MAX} characters or fewer.`;
  }

  if (!problemStatement) {
    nextErrors.problemStatement = 'Problem Statement is required.';
  } else if (problemStatement.length > LIMITS.PROBLEM_MAX) {
    nextErrors.problemStatement = `Problem Statement must be ${LIMITS.PROBLEM_MAX} characters or fewer.`;
  }

  const ghErr = validateOptionalHttpUrl(
    input.githubUrl,
    'GitHub Repository URL'
  );
  if (ghErr) nextErrors.githubUrl = ghErr;

  const depErr = validateOptionalHttpUrl(
    input.deploymentUrl,
    'Deployment / Live Demo URL'
  );
  if (depErr) nextErrors.deploymentUrl = depErr;

  const drvErr = validateOptionalHttpUrl(input.driveUrl, 'Google Drive URL');
  if (drvErr) nextErrors.driveUrl = drvErr;

  const startErr = validateOptionalIsoDate(input.startDate, 'Start Date');
  if (startErr) nextErrors.startDate = startErr;

  const expectedErr = validateOptionalIsoDate(
    input.expectedCompletionDate,
    'Expected Completion Date'
  );
  if (expectedErr) nextErrors.expectedCompletionDate = expectedErr;

  const actualErr = validateOptionalIsoDate(
    input.actualCompletionDate,
    'Actual Completion Date'
  );
  if (actualErr) nextErrors.actualCompletionDate = actualErr;

  return nextErrors;
}

export function parseIsoDateLocal(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatIsoDate(iso: string | undefined): string {
  if (!iso) return '—';
  const dt = parseIsoDateLocal(iso);
  if (!dt) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function getDaysFromToday(iso: string): number | null {
  const target = parseIsoDateLocal(iso);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isProjectOverdue(project: {
  status: ProjectStatus;
  expectedCompletionDate?: string;
}): boolean {
  if (
    !project.expectedCompletionDate ||
    project.status === 'completed' ||
    project.status === 'dropped'
  ) {
    return false;
  }
  const diff = getDaysFromToday(project.expectedCompletionDate);
  return diff !== null && diff < 0;
}

export function isPreviewableMime(
  mimeType: string,
  fileName: string
): 'image' | 'pdf' | 'text' | null {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();
  if (lowerMime.startsWith('image/') && !lowerMime.includes('svg')) {
    return 'image';
  }
  if (lowerMime === 'image/svg+xml' || lowerName.endsWith('.svg')) {
    return 'image';
  }
  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    lowerMime.startsWith('text/') ||
    lowerMime === 'application/json' ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.json') ||
    lowerName.endsWith('.csv')
  ) {
    return 'text';
  }
  return null;
}

export function getFriendlyErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) return 'An unexpected error occurred.';
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied while accessing your workspace data. Verify the deployed Firestore security rules and try again.';
      }
      if (parsed.error.includes('Quota exceeded')) {
        return 'Firestore daily free-tier quota exceeded. Quota resets tomorrow.';
      }
      return parsed.error;
    }
  } catch {
    // Non-JSON error message
  }
  return err.message;
}
