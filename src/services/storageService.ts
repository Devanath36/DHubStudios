import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  UploadTask,
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import {
  Attachment,
  LIMITS,
  ParentType,
  StorageBackend,
  UploadProgressItem,
} from '../types';
import {
  getFileExtension,
  getTimestampMs,
  validateFileForUpload,
} from '../utils/validation';

function generateId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`;
}

export function buildFileKey(file: File): string {
  const safeName = file.name.trim().replace(/\s+/g, '_').slice(0, 180);
  return `${safeName}__${file.size}__${file.lastModified}`.slice(0, 300);
}

function sanitizeStorageFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .replace(/[\\/]+/g, '_')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (cleaned || 'file').slice(0, 140);
}

function inferMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return file.type.trim().slice(0, LIMITS.MIME_TYPE_MAX);
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    md: 'text/markdown',
    txt: 'text/plain',
    json: 'application/json',
    csv: 'text/csv',
    xml: 'application/xml',
    yaml: 'application/yaml',
    yml: 'application/yaml',
    sql: 'application/sql',
    html: 'text/html',
    css: 'text/css',
    js: 'text/javascript',
    jsx: 'text/javascript',
    ts: 'text/typescript',
    tsx: 'text/typescript',
    py: 'text/x-python',
    java: 'text/x-java-source',
    c: 'text/x-c',
    cpp: 'text/x-c++src',
    h: 'text/x-c',
    cs: 'text/plain',
    go: 'text/x-go',
    rs: 'text/x-rustsrc',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    zip: 'application/zip',
    tar: 'application/x-tar',
    gz: 'application/gzip',
    tgz: 'application/gzip',
    '7z': 'application/x-7z-compressed',
    rar: 'application/vnd.rar',
    glb: 'model/gltf-binary',
    gltf: 'model/gltf+json',
    obj: 'text/plain',
    stl: 'application/octet-stream',
    fbx: 'application/octet-stream',
  };
  return map[ext] || 'application/octet-stream';
}

export type StorageConnectionState =
  | 'connected'
  | 'not_provisioned'
  | 'misconfigured'
  | 'error'
  | 'unreachable';

export interface StorageBackendStatus {
  activeBackend: StorageBackend;
  connectionState: StorageConnectionState;
  httpStatus?: number;
  configured: boolean;
  bucketConfigured: boolean;
  bucketProvisioned: boolean;
  bucketName: string;
  projectId: string;
  maxUploadBytes: number;
  maxUploadLabel: string;
  effectiveUploadLimitLabel: string;
  maxTotalBytes: number;
  maxTotalLabel: string;
  message: string;
  setupSteps: string[];
  checkedAt: number;
}

const STATUS_CACHE_READY_TTL_MS = 60_000;
const STATUS_CACHE_UNREADY_TTL_MS = 15_000;
let cachedBackendStatus: StorageBackendStatus | null = null;
let pendingBackendProbe: Promise<StorageBackendStatus> | null = null;

function buildSetupSteps(projectId: string, bucketName: string): string[] {
  return [
    `Open Firebase Console for project "${projectId}" and upgrade the billing plan to Blaze (required to create a default Cloud Storage bucket).`,
    `Go to Build → Storage → Get started and create the bucket "${bucketName}".`,
    `Deploy the repository's storage.rules file (firebase deploy --only storage) to enforce the 2 GB per-file limit and workspace path restrictions.`,
    `Click "Refresh Status" here to confirm the bucket is reachable before uploading files.`,
  ];
}

function buildStatus(
  overrides: Partial<StorageBackendStatus> & {
    connectionState: StorageConnectionState;
    configured: boolean;
    bucketConfigured: boolean;
    bucketProvisioned: boolean;
    message: string;
  }
): StorageBackendStatus {
  const bucketName = (firebaseConfig.storageBucket ?? '').trim();
  const projectId = (firebaseConfig.projectId ?? '').trim();
  const effectiveUploadLimitLabel = overrides.bucketProvisioned
    ? `${LIMITS.MAX_FILE_SIZE_LABEL} per file`
    : `Unavailable until bucket is provisioned (${LIMITS.MAX_FILE_SIZE_LABEL} target)`;
  return {
    activeBackend: 'firebase_storage',
    bucketName,
    projectId,
    maxUploadBytes: LIMITS.MAX_FILE_BYTES,
    maxUploadLabel: LIMITS.MAX_FILE_SIZE_LABEL,
    effectiveUploadLimitLabel,
    maxTotalBytes: LIMITS.MAX_TOTAL_STORAGE_BYTES,
    maxTotalLabel: LIMITS.MAX_TOTAL_STORAGE_LABEL,
    setupSteps: overrides.bucketProvisioned ? [] : buildSetupSteps(projectId, bucketName),
    checkedAt: Date.now(),
    ...overrides,
  };
}

export function getCachedStorageBackendStatus(): StorageBackendStatus | null {
  return cachedBackendStatus;
}

export async function checkStorageBackendStatus(
  forceRefresh = false
): Promise<StorageBackendStatus> {
  if (!forceRefresh && cachedBackendStatus) {
    const ttl = cachedBackendStatus.bucketProvisioned
      ? STATUS_CACHE_READY_TTL_MS
      : STATUS_CACHE_UNREADY_TTL_MS;
    if (Date.now() - cachedBackendStatus.checkedAt < ttl) {
      return cachedBackendStatus;
    }
  }
  if (pendingBackendProbe && !forceRefresh) {
    return pendingBackendProbe;
  }

  pendingBackendProbe = (async () => {
    const bucketName = (firebaseConfig.storageBucket ?? '').trim();
    const projectId = (firebaseConfig.projectId ?? '').trim();

    if (!projectId || !bucketName) {
      const status = buildStatus({
        connectionState: 'misconfigured',
        configured: false,
        bucketConfigured: Boolean(bucketName),
        bucketProvisioned: false,
        message: 'Firebase Storage configuration is missing projectId or storageBucket in firebase-applet-config.json.',
      });
      cachedBackendStatus = status;
      return status;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const probeUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
        bucketName
      )}/o?maxResults=1`;
      const resp = await fetch(probeUrl, {
        method: 'GET',
        signal: controller.signal,
      });

      if (resp.status === 404) {
        const status = buildStatus({
          connectionState: 'not_provisioned',
          httpStatus: 404,
          configured: true,
          bucketConfigured: true,
          bucketProvisioned: false,
          message: `Firebase Storage bucket "${bucketName}" is not provisioned yet (HTTP 404). Files are NOT saved in Firestore—enable Firebase Storage on project "${projectId}" to upload files.`,
        });
        cachedBackendStatus = status;
        return status;
      }

      if (resp.ok || resp.status === 401 || resp.status === 403) {
        const status = buildStatus({
          connectionState: 'connected',
          httpStatus: resp.status,
          configured: true,
          bucketConfigured: true,
          bucketProvisioned: true,
          message:
            resp.ok
              ? `Connected to Firebase Storage bucket "${bucketName}". Uploads use Firebase Storage (resumable, up to ${LIMITS.MAX_FILE_SIZE_LABEL} per file); Firestore stores metadata only.`
              : `Firebase Storage bucket "${bucketName}" is provisioned (list access restricted with HTTP ${resp.status}). Resumable uploads go to Firebase Storage; Firestore stores metadata only.`,
        });
        cachedBackendStatus = status;
        return status;
      }

      const status = buildStatus({
        connectionState: 'error',
        httpStatus: resp.status,
        configured: true,
        bucketConfigured: true,
        bucketProvisioned: false,
        message: `Firebase Storage bucket "${bucketName}" returned HTTP ${resp.status}. Verify Storage status in Firebase Console for project "${projectId}".`,
      });
      cachedBackendStatus = status;
      return status;
    } catch {
      const status = buildStatus({
        connectionState: 'unreachable',
        configured: true,
        bucketConfigured: true,
        bucketProvisioned: false,
        message: `Could not reach Firebase Storage bucket "${bucketName}". Check your internet connection or Firebase Console status.`,
      });
      cachedBackendStatus = status;
      return status;
    } finally {
      clearTimeout(timer);
      pendingBackendProbe = null;
    }
  })();

  return pendingBackendProbe;
}

function isCanceledError(err: unknown): boolean {
  const code = (err as { code?: string })?.code?.toLowerCase() ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return code === 'storage/canceled' || msg.includes('upload canceled');
}

function extractServerResponseDetail(err: unknown): { httpStatus?: number; detail?: string } {
  const customData = (err as { customData?: { serverResponse?: string } })?.customData;
  const serverResponse = customData?.serverResponse;
  if (!serverResponse || typeof serverResponse !== 'string') {
    return {};
  }
  try {
    const parsed = JSON.parse(serverResponse) as {
      error?: { code?: number; message?: string };
    };
    return {
      httpStatus: parsed?.error?.code,
      detail: parsed?.error?.message,
    };
  } catch {
    return { detail: serverResponse.slice(0, 240) };
  }
}

function formatFirebaseStorageError(err: unknown, fileName: string): string {
  const code = ((err as { code?: string })?.code ?? '').toLowerCase();
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLowerCase();
  const bucketName = (firebaseConfig.storageBucket ?? '').trim();
  const projectId = (firebaseConfig.projectId ?? '').trim();
  const { httpStatus, detail } = extractServerResponseDetail(err);

  if (isCanceledError(err)) {
    return `Upload canceled for "${fileName}".`;
  }

  if (
    lower.includes('exceeds') ||
    lower.includes('already uploaded') ||
    lower.includes('already uploading') ||
    lower.includes('not a supported')
  ) {
    return rawMessage;
  }

  if (
    code === 'storage/bucket-not-found' ||
    httpStatus === 404 ||
    (detail && detail.toLowerCase().includes('not found'))
  ) {
    return `Firebase Storage bucket "${bucketName}" was not found (HTTP 404). Open Firebase Console for project "${projectId}", enable Storage (Blaze plan required), and deploy storage.rules before uploading "${fileName}".`;
  }

  if (code === 'storage/unauthorized' || httpStatus === 403) {
    return `Permission denied while uploading "${fileName}" to Firebase Storage. Verify storage.rules allows writes up to ${LIMITS.MAX_FILE_SIZE_LABEL} and has been deployed.`;
  }

  if (code === 'storage/quota-exceeded') {
    return `Firebase Storage quota exceeded while uploading "${fileName}". Check your bucket quota and billing plan in Firebase Console.`;
  }

  if (code === 'storage/retry-limit-exceeded') {
    return `Upload timed out for "${fileName}" after multiple retries. Check your connection and click Retry.`;
  }

  if (code === 'storage/invalid-checksum') {
    return `File checksum mismatch while uploading "${fileName}". Click Retry to upload again.`;
  }

  if (code === 'storage/unknown') {
    if (detail) {
      return `Firebase Storage error uploading "${fileName}"${httpStatus ? ` (HTTP ${httpStatus})` : ''}: ${detail}`;
    }
    return `Firebase Storage returned an unknown error for "${fileName}". Confirm Storage is enabled for bucket "${bucketName}" in Firebase Console (project "${projectId}") and that storage.rules is deployed.`;
  }

  if (lower.includes('offline') || lower.includes('network')) {
    return `No internet connection while uploading "${fileName}". Reconnect and click Retry.`;
  }

  return `Failed to upload "${fileName}": ${detail || rawMessage}`;
}

interface ActiveUploadEntry {
  task: UploadTask;
  pause: () => boolean;
  resume: () => boolean;
  cancel: () => boolean;
}

const activeUploads = new Map<string, ActiveUploadEntry>();
const inFlightKeys = new Set<string>();

export function pauseUpload(fileKey: string): boolean {
  const entry = activeUploads.get(fileKey);
  return entry ? entry.pause() : false;
}

export function resumeUpload(fileKey: string): boolean {
  const entry = activeUploads.get(fileKey);
  return entry ? entry.resume() : false;
}

export function cancelUpload(fileKey: string): boolean {
  const entry = activeUploads.get(fileKey);
  return entry ? entry.cancel() : false;
}

export function getActiveUploadCount(): number {
  return activeUploads.size;
}

export function subscribeAttachments(
  _ownerId: string,
  onData: (attachments: Attachment[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'attachments';
  const q = query(collection(db, path));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Attachment[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Attachment, 'id'>),
        }))
        .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function buildStoragePath(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  fileName: string
): string {
  const folder =
    parentType === 'project'
      ? 'projects'
      : parentType === 'idea'
        ? 'ideas'
        : 'uploads';
  const folderId = parentType === 'standalone' ? 'standalone' : parentId || 'standalone';
  const safeName = sanitizeStorageFileName(fileName);
  const uniquePrefix = `${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
  return `users/${ownerId}/${folder}/${folderId}/${uniquePrefix}_${safeName}`;
}

async function cleanupStorageObjectBestEffort(storagePath: string): Promise<void> {
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing object or cleanup errors when bucket is unprovisioned
  }
}

export async function uploadAttachment(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  file: File,
  existingAttachments: Attachment[] = [],
  onProgress?: (item: UploadProgressItem) => void
): Promise<string> {
  const validationError = validateFileForUpload(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const fileKey = buildFileKey(file);
  const extension = getFileExtension(file.name);
  const normalizedParentId = parentType === 'standalone' ? '' : parentId;
  const dedupeToken = `${parentType}:${normalizedParentId}:${fileKey}`;

  // Prevent duplicate uploads & duplicate file references
  const alreadyExists = existingAttachments.some(
    (a) =>
      (parentType === 'standalone'
        ? a.parentType === 'standalone'
        : a.parentType === parentType && a.parentId === normalizedParentId) &&
      (a.fileKey === fileKey ||
        (a.fileName === file.name.trim() && a.fileSize === file.size))
  );
  if (alreadyExists) {
    throw new Error(`"${file.name}" is already uploaded here.`);
  }

  if (inFlightKeys.has(dedupeToken)) {
    throw new Error(`"${file.name}" is already uploading.`);
  }

  inFlightKeys.add(dedupeToken);

  const fileName = file.name.trim().slice(0, LIMITS.FILE_NAME_MAX);
  const mimeType = inferMimeType(file);
  const attachmentId = generateId('att');
  const attachmentPath = `attachments/${attachmentId}`;
  const storagePath = buildStoragePath(ownerId, parentType, normalizedParentId, fileName);
  const storageRef = ref(storage, storagePath);

  try {
    onProgress?.({
      fileKey,
      fileName,
      percent: 0,
      bytesTransferred: 0,
      totalBytes: file.size,
      extension,
      status: 'uploading',
      storagePath,
    });

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const offlineMsg = `No internet connection. Reconnect and click Retry to upload "${fileName}".`;
      onProgress?.({
        fileKey,
        fileName,
        percent: 0,
        bytesTransferred: 0,
        totalBytes: file.size,
        extension,
        status: 'error',
        error: offlineMsg,
      });
      throw new Error(offlineMsg);
    }

    const uploadTask = uploadBytesResumable(storageRef, file, {
      contentType: mimeType,
      customMetadata: {
        ownerId,
        parentType,
        parentId: normalizedParentId || 'standalone',
        originalFileName: fileName,
      },
    });

    activeUploads.set(fileKey, {
      task: uploadTask,
      pause: () => uploadTask.pause(),
      resume: () => uploadTask.resume(),
      cancel: () => uploadTask.cancel(),
    });

    let downloadUrl = '';
    try {
      await new Promise<void>((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const total = snapshot.totalBytes || file.size;
            const transferred = snapshot.bytesTransferred;
            const percent =
              total > 0 ? Math.min(99, Math.round((transferred / total) * 100)) : 0;
            const mappedStatus: UploadProgressItem['status'] =
              snapshot.state === 'paused' ? 'paused' : 'uploading';
            onProgress?.({
              fileKey,
              fileName,
              percent,
              bytesTransferred: transferred,
              totalBytes: total,
              extension,
              status: mappedStatus,
              storagePath,
            });
          },
          (error) => reject(error),
          () => resolve()
        );
      });

      downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
    } catch (uploadErr) {
      activeUploads.delete(fileKey);
      const canceled = isCanceledError(uploadErr);
      if (canceled) {
        await cleanupStorageObjectBestEffort(storagePath);
      }
      const friendly = formatFirebaseStorageError(uploadErr, fileName);
      onProgress?.({
        fileKey,
        fileName,
        percent: 0,
        bytesTransferred: 0,
        totalBytes: file.size,
        extension,
        status: canceled ? 'canceled' : 'error',
        error: friendly,
        storagePath,
      });
      throw new Error(friendly);
    } finally {
      activeUploads.delete(fileKey);
    }

    // Save metadata independently in Firestore ONLY after Firebase Storage upload succeeds
    try {
      await setDoc(doc(db, 'attachments', attachmentId), {
        ownerId,
        parentType,
        parentId: normalizedParentId,
        storageBackend: 'firebase_storage',
        storagePath,
        downloadUrl,
        blobId: '',
        fileKey,
        fileName,
        mimeType,
        fileSize: file.size,
        chunkCount: 0,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      await cleanupStorageObjectBestEffort(storagePath);
      const rawErr = error instanceof Error ? error.message : String(error);
      const friendly = `File "${fileName}" uploaded to Firebase Storage, but saving its metadata in Firestore failed (${rawErr}). The uploaded file was cleaned up—please click Retry.`;
      onProgress?.({
        fileKey,
        fileName,
        percent: 0,
        bytesTransferred: 0,
        totalBytes: file.size,
        extension,
        status: 'error',
        error: friendly,
      });
      handleFirestoreError(error, OperationType.CREATE, attachmentPath);
    }

    cachedBackendStatus = null;

    onProgress?.({
      fileKey,
      fileName,
      percent: 100,
      bytesTransferred: file.size,
      totalBytes: file.size,
      extension,
      status: 'done',
      storagePath,
    });
    return attachmentId;
  } finally {
    inFlightKeys.delete(dedupeToken);
  }
}

export async function uploadAttachmentsWithConcurrency(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  files: File[],
  existingAttachments: Attachment[] = [],
  onProgress?: (item: UploadProgressItem) => void,
  concurrency: number = LIMITS.UPLOAD_CONCURRENCY
): Promise<{ succeeded: string[]; failed: Array<{ file: File; error: string }> }> {
  const succeeded: string[] = [];
  const failed: Array<{ file: File; error: string }> = [];
  if (files.length === 0) return { succeeded, failed };

  const normalizedParentId = parentType === 'standalone' ? '' : parentId;
  const uniqueFiles: File[] = [];
  const seenKeys = new Set<string>();
  for (const file of files) {
    const fileKey = buildFileKey(file);
    const dedupeToken = `${parentType}:${normalizedParentId}:${fileKey}`;
    const alreadyExists = existingAttachments.some(
      (a) =>
        (parentType === 'standalone'
          ? a.parentType === 'standalone'
          : a.parentType === parentType && a.parentId === normalizedParentId) &&
        (a.fileKey === fileKey ||
          (a.fileName === file.name.trim() && a.fileSize === file.size))
    );
    if (alreadyExists) {
      failed.push({ file, error: `"${file.name}" is already uploaded here.` });
      continue;
    }
    if (inFlightKeys.has(dedupeToken) || seenKeys.has(fileKey)) {
      failed.push({ file, error: `"${file.name}" is already uploading.` });
      continue;
    }
    seenKeys.add(fileKey);
    uniqueFiles.push(file);
    onProgress?.({
      fileKey,
      fileName: file.name,
      percent: 0,
      bytesTransferred: 0,
      totalBytes: file.size,
      extension: getFileExtension(file.name),
      status: 'queued',
    });
  }

  if (uniqueFiles.length === 0) return { succeeded, failed };

  const workerCount = Math.max(1, Math.min(concurrency, uniqueFiles.length));
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < uniqueFiles.length) {
      const currentIndex = cursor++;
      const file = uniqueFiles[currentIndex];
      try {
        const id = await uploadAttachment(
          ownerId,
          parentType,
          normalizedParentId,
          file,
          existingAttachments,
          onProgress
        );
        succeeded.push(id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : `Failed to upload "${file.name}".`;
        failed.push({ file, error: msg });
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return { succeeded, failed };
}

/**
 * Associate already-uploaded standalone attachments to a saved project or idea.
 * Metadata-only Firestore update — NEVER re-uploads files.
 */
export async function associateAttachmentsToParent(
  attachmentIds: string[],
  parentType: 'project' | 'idea',
  parentId: string,
  existingParentAttachments: Attachment[] = []
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(attachmentIds.filter(Boolean)));
  const associated: string[] = [];
  const existingKeys = new Set(
    existingParentAttachments.map(
      (a) => a.fileKey || `${a.fileName}__${a.fileSize}`
    )
  );

  for (const attId of uniqueIds) {
    const path = `attachments/${attId}`;
    try {
      const snap = await getDoc(doc(db, 'attachments', attId));
      if (!snap.exists()) continue;
      const data = snap.data() as Omit<Attachment, 'id'>;
      const key = data.fileKey || `${data.fileName}__${data.fileSize}`;
      if (data.parentType === parentType && data.parentId === parentId) {
        associated.push(attId);
        continue;
      }
      if (existingKeys.has(key)) {
        continue;
      }
      await updateDoc(doc(db, 'attachments', attId), {
        parentType,
        parentId,
      });
      existingKeys.add(key);
      associated.push(attId);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return associated;
}

/**
 * Remove an attachment reference from a project/idea WITHOUT deleting the cloud file.
 * Keeps the uploaded file safely accessible under standalone workspace files.
 */
export async function detachAttachmentReference(attachmentId: string): Promise<void> {
  const path = `attachments/${attachmentId}`;
  try {
    await updateDoc(doc(db, 'attachments', attachmentId), {
      parentType: 'standalone',
      parentId: '',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function linkExistingAttachmentToParent(
  _ownerId: string,
  parentType: 'project' | 'idea',
  parentId: string,
  sourceAttachment: Attachment
): Promise<string> {
  const path = `attachments/${sourceAttachment.id}`;
  try {
    await updateDoc(doc(db, 'attachments', sourceAttachment.id), {
      parentType,
      parentId,
    });
    return sourceAttachment.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAttachmentBlob(
  _ownerId: string,
  attachment: Attachment
): Promise<{ blob?: Blob; directUrl?: string }> {
  if (attachment.downloadUrl) {
    return { directUrl: attachment.downloadUrl };
  }
  if (attachment.storagePath) {
    try {
      const directUrl = await getDownloadURL(ref(storage, attachment.storagePath));
      return { directUrl };
    } catch (err) {
      throw new Error(formatFirebaseStorageError(err, attachment.fileName));
    }
  }
  throw new Error(
    `File "${attachment.fileName}" has no Firebase Storage location. Firestore does not store file contents—please re-upload this file once Firebase Storage is provisioned.`
  );
}

export async function deleteAttachmentRecord(
  _ownerId: string,
  attachment: Attachment,
  allAttachments: Attachment[]
): Promise<void> {
  const path = `attachments/${attachment.id}`;
  try {
    await deleteDoc(doc(db, 'attachments', attachment.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  if (attachment.storagePath) {
    const otherRefs = allAttachments.filter(
      (a) => a.id !== attachment.id && a.storagePath === attachment.storagePath
    );
    if (otherRefs.length === 0) {
      await cleanupStorageObjectBestEffort(attachment.storagePath);
      cachedBackendStatus = null;
    }
  }
}
