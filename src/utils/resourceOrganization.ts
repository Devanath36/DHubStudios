import { Attachment } from '../types';

export type ResourceCategory =
  | 'documentation'
  | 'research'
  | 'references'
  | 'code'
  | 'images'
  | 'videos'
  | 'archives'
  | 'models_3d'
  | 'pdfs'
  | 'other';

export const RESOURCE_CATEGORY_LABELS: Record<ResourceCategory, string> = {
  documentation: 'Documentation',
  research: 'Research',
  references: 'References',
  pdfs: 'PDFs',
  images: 'Images',
  videos: 'Videos',
  code: 'Source Code',
  archives: 'ZIP & Archives',
  models_3d: '3D Models',
  other: 'Other Files',
};

const RESOURCE_META_STORAGE_KEY = 'dh_studio_resource_meta_v1';

export interface ResourceLocalMeta {
  displayName?: string;
  folder?: string;
}

export type ResourceMetaMap = Record<string, ResourceLocalMeta>;

export function loadResourceMetaMap(): ResourceMetaMap {
  try {
    const raw = window.localStorage.getItem(RESOURCE_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ResourceMetaMap;
    }
  } catch {
    // Ignore localStorage parse errors
  }
  return {};
}

export function saveResourceMetaMap(map: ResourceMetaMap): void {
  try {
    window.localStorage.setItem(RESOURCE_META_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export function getResourceDisplayName(
  attachment: Attachment,
  metaMap: ResourceMetaMap
): string {
  const custom = metaMap[attachment.id]?.displayName?.trim();
  return custom || attachment.fileName;
}

export function getResourceFolder(
  attachment: Attachment,
  metaMap: ResourceMetaMap
): string {
  const custom = metaMap[attachment.id]?.folder?.trim();
  if (custom) return custom;
  return RESOURCE_CATEGORY_LABELS[classifyResourceCategory(attachment)];
}

export function classifyResourceCategory(attachment: Attachment): ResourceCategory {
  const name = attachment.fileName.toLowerCase();
  const mime = (attachment.mimeType || '').toLowerCase();
  const ext = name.includes('.') ? name.split('.').pop() || '' : '';

  if (['glb', 'gltf', 'obj', 'stl', 'fbx', 'blend', 'dae', '3ds'].includes(ext)) {
    return 'models_3d';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdfs';
  }
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'avif'].includes(ext)) {
    return 'images';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'mkv', 'avi'].includes(ext)) {
    return 'videos';
  }
  if (['zip', 'tar', 'gz', 'tgz', '7z', 'rar', 'bz2'].includes(ext) || mime.includes('zip') || mime.includes('archive')) {
    return 'archives';
  }
  if (
    ['js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'cs', 'go', 'rs', 'rb', 'php', 'sql', 'sh', 'json', 'yaml', 'yml', 'xml', 'html', 'css', 'scss', 'toml', 'env'].includes(ext)
  ) {
    return 'code';
  }
  if (['md', 'markdown', 'doc', 'docx', 'txt', 'rtf', 'odt', 'ppt', 'pptx'].includes(ext)) {
    if (name.includes('research') || name.includes('paper') || name.includes('study') || name.includes('analysis')) {
      return 'research';
    }
    if (name.includes('ref') || name.includes('spec') || name.includes('api') || name.includes('guide') || name.includes('manual')) {
      return 'references';
    }
    return 'documentation';
  }
  if (['csv', 'xls', 'xlsx'].includes(ext)) {
    return 'research';
  }
  return 'other';
}

export function getResourceKindMatchesMode(
  attachment: Attachment,
  mode: 'docs' | 'library' | 'references' | 'files' | 'downloads'
): boolean {
  const cat = classifyResourceCategory(attachment);
  const name = attachment.fileName.toLowerCase();
  if (mode === 'files' || mode === 'downloads') return true;
  if (mode === 'docs') {
    return cat === 'documentation' || cat === 'pdfs';
  }
  if (mode === 'library') {
    return (
      cat === 'research' ||
      cat === 'pdfs' ||
      name.includes('research') ||
      name.includes('paper') ||
      name.includes('report')
    );
  }
  if (mode === 'references') {
    return (
      cat === 'references' ||
      cat === 'code' ||
      cat === 'documentation' ||
      name.includes('ref') ||
      name.includes('spec') ||
      name.includes('api')
    );
  }
  return true;
}

export const DEFAULT_VIRTUAL_FOLDERS = [
  'Documentation',
  'Research',
  'References',
  'Source Code',
  'Images',
  'Videos',
  'PDFs',
  'ZIP & Archives',
  '3D Models',
  'Other Files',
] as const;

export function getProjectAccentCoverGradient(seed: string): string {
  const gradients = [
    'bg-gradient-to-br from-[#DEF3EA] via-[#EAF7F1] to-[#F4FAF7] dark:from-[#0d281f] dark:via-[#0a1d17] dark:to-[#08120f]',
    'bg-gradient-to-br from-[#DDF2F0] via-[#E9F6F5] to-[#F3FAF9] dark:from-[#0b2926] dark:via-[#091c1a] dark:to-[#081210]',
    'bg-gradient-to-br from-[#E2F2E8] via-[#ECF7F0] to-[#F4FAF6] dark:from-[#11261c] dark:via-[#0c1b14] dark:to-[#08110d]',
    'bg-gradient-to-br from-[#DCF3EB] via-[#E9F7F2] to-[#F3FAF7] dark:from-[#0f2b22] dark:via-[#0a1c17] dark:to-[#081211]',
    'bg-gradient-to-br from-[#DFF0EE] via-[#EAF5F4] to-[#F3F9F8] dark:from-[#0b2220] dark:via-[#091918] dark:to-[#071110]',
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return gradients[hash % gradients.length];
}
