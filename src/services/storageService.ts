import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  UploadTask,
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import {
  Attachment,
  LIMITS,
  ParentType,
  StorageBackend,
  UploadProgressItem,
} from '../types';
import {
  formatBytes,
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

function sanitizeStorageFileName(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkLen = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkLen) {
    const end = Math.min(i + chunkLen, bytes.length);
    for (let j = i; j < end; j++) {
      binary += String.fromCharCode(bytes[j]);
    }
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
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

export interface StorageBackendStatus {
  activeBackend: StorageBackend;
  bucketConfigured: boolean;
  bucketProvisioned: boolean;
  bucketName: string;
  projectId: string;
  maxUploadBytes: number;
  maxUploadLabel: string;
  checkedAt: number;
}

const BACKEND_CACHE_TTL_MS = 60_000;
let cachedBackendStatus: StorageBackendStatus | null = null;
let pendingBackendProbe: Promise<StorageBackendStatus> | null = null;

function getFirebaseProjectMeta(): { projectId: string; bucketName: string } {
  const opts = storage.app.options;
  return {
    projectId: opts.projectId || 'your Firebase project',
    bucketName: opts.storageBucket || '',
  };
}

function buildStatus(bucketProvisioned: boolean): StorageBackendStatus {
  const { projectId, bucketName } = getFirebaseProjectMeta();
  return {
    activeBackend: bucketProvisioned ? 'firebase_storage' : 'firestore_chunks',
    bucketConfigured: Boolean(bucketName),
    bucketProvisioned,
    bucketName,
    projectId,
    maxUploadBytes: bucketProvisioned
      ? LIMITS.MAX_FILE_BYTES
      : LIMITS.FIRESTORE_STORAGE_MAX_BYTES,
    maxUploadLabel: bucketProvisioned
      ? LIMITS.MAX_FILE_SIZE_LABEL
      : LIMITS.FIRESTORE_STORAGE_MAX_LABEL,
    checkedAt: Date.now(),
  };
}

export function getCachedStorageBackendStatus(): StorageBackendStatus | null {
  return cachedBackendStatus;
}

export async function checkStorageBackendStatus(
  forceRefresh = false
): Promise<StorageBackendStatus> {
  if (
    !forceRefresh &&
    cachedBackendStatus &&
    Date.now() - cachedBackendStatus.checkedAt < BACKEND_CACHE_TTL_MS
  ) {
    return cachedBackendStatus;
  }
  if (pendingBackendProbe && !forceRefresh) {
    return pendingBackendProbe;
  }

  const { bucketName } = getFirebaseProjectMeta();
  if (!bucketName) {
    cachedBackendStatus = buildStatus(false);
    return cachedBackendStatus;
  }

  // Avoid wrongly caching unprovisioned state while the browser is offline
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return cachedBackendStatus ?? buildStatus(false);
  }

  pendingBackendProbe = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(
        `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucketName)}/o?maxResults=1`,
        { method: 'GET', signal: controller.signal }
      );
      // 404 from Firebase Storage REST API means the bucket itself has not been provisioned
      if (resp.status === 404) {
        cachedBackendStatus = buildStatus(false);
      } else {
        // 2xx, 401, or 403 indicates the bucket exists
        cachedBackendStatus = buildStatus(true);
      }
      return cachedBackendStatus;
    } catch {
      // Transient network error: preserve last known status or try Cloud Storage first
      return cachedBackendStatus ?? buildStatus(true);
    } finally {
      clearTimeout(timer);
      pendingBackendProbe = null;
    }
  })();

  return pendingBackendProbe;
}

interface ParsedStorageError {
  code: string;
  httpStatus: number | null;
  serverMessage: string;
  isBucketMissing: boolean;
}

export function extractStorageServerError(err: unknown): ParsedStorageError {
  const errObj = err as {
    code?: string;
    message?: string;
    status_?: number;
    customData?: { serverResponse?: string };
  };
  const code = (errObj?.code ?? '').toLowerCase();
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  let httpStatus: number | null =
    typeof errObj?.status_ === 'number' && errObj.status_ > 0
      ? errObj.status_
      : null;
  let serverMessage = '';

  const rawResp = errObj?.customData?.serverResponse;
  if (typeof rawResp === 'string' && rawResp.trim().length > 0) {
    try {
      const parsed = JSON.parse(rawResp) as {
        error?: { code?: number; message?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') {
          httpStatus = parsed.error.code;
        }
        if (typeof parsed.error.message === 'string') {
          serverMessage = parsed.error.message;
        }
      }
    } catch {
      serverMessage = rawResp.trim().slice(0, 240);
    }
  }

  const combined = `${rawMessage} ${serverMessage}`.toLowerCase();
  const isBucketMissing =
    code === 'storage/bucket-not-found' ||
    httpStatus === 404 ||
    combined.includes('bucket does not exist') ||
    combined.includes('specified bucket') ||
    (code === 'storage/unknown' && combined.includes('not found'));

  return { code, httpStatus, serverMessage, isBucketMissing };
}

function formatStorageUploadError(err: unknown, fileName: string): string {
  const { code, httpStatus, serverMessage, isBucketMissing } =
    extractStorageServerError(err);
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLowerCase();
  const { projectId, bucketName } = getFirebaseProjectMeta();

  if (code === 'storage/canceled' || lower.includes('upload canceled')) {
    return `Upload canceled for "${fileName}". No incomplete attachment was saved.`;
  }
  if (code === 'storage/quota-exceeded' || lower.includes('quota')) {
    return `Storage quota exceeded while uploading "${fileName}". Check your Firebase billing and quota limits in Firebase Console.`;
  }
  if (isBucketMissing) {
    return `Firebase Cloud Storage bucket "${bucketName || projectId}" has not been created yet (HTTP 404). Enable Storage on the Blaze plan in Firebase Console for project "${projectId}" and deploy storage.rules for files over ${LIMITS.FIRESTORE_STORAGE_MAX_LABEL} up to ${LIMITS.MAX_FILE_SIZE_LABEL}.`;
  }
  if (code === 'storage/unauthenticated') {
    return `Storage access rejected (unauthenticated). Ensure storage.rules is deployed for personal workspace uploads.`;
  }
  if (code === 'storage/unauthorized') {
    return `Storage permission denied. Verify storage.rules is deployed for project "${projectId}".`;
  }
  if (code === 'storage/retry-limit-exceeded') {
    return `Network interruption exceeded retry limits while uploading "${fileName}". Check your connection and click Retry.`;
  }
  if (code === 'storage/unknown') {
    const detail = serverMessage || (httpStatus ? `HTTP ${httpStatus}` : 'unexpected server response');
    return `Storage upload failed for "${fileName}" (${detail}). Check your connection and try again.`;
  }
  if (
    lower.includes('network connection lost') ||
    lower.includes('offline') ||
    lower.includes('timed out')
  ) {
    return rawMessage;
  }
  if (lower.includes('cors') || lower.includes('network') || lower.includes('failed to fetch')) {
    return `Network error while uploading "${fileName}". Check your internet connection and click Retry.`;
  }
  if (
    rawMessage.includes('exceeds') ||
    rawMessage.includes('already attached') ||
    rawMessage.includes('already uploading') ||
    rawMessage.includes('not a supported')
  ) {
    return rawMessage;
  }
  return `Failed to upload "${fileName}": ${rawMessage}`;
}

function isCanceledError(err: unknown): boolean {
  const code = (err as { code?: string })?.code?.toLowerCase() ?? '';
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return code === 'storage/canceled' || msg.includes('upload canceled');
}

function makeCanceledError(): Error {
  const err = new Error('Upload canceled') as Error & { code: string };
  err.code = 'storage/canceled';
  return err;
}

// Unified active upload registry supporting both Firebase Storage resumable tasks
// and Firestore chunked uploads (pause / resume / cancel)
interface ActiveUploadEntry {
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

async function runWithNetworkGuard<T>(
  work: () => Promise<T>,
  fileName: string,
  isCanceled: () => boolean,
  timeoutMs = 30_000
): Promise<T> {
  if (isCanceled()) {
    throw makeCanceledError();
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      `Network connection lost while uploading "${fileName}". Reconnect and click Retry.`
    );
  }

  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', onOffline);
      }
      fn();
    };

    const onOffline = () => {
      finish(() =>
        reject(
          new Error(
            `Network connection lost while uploading "${fileName}". Reconnect and click Retry.`
          )
        )
      );
    };

    const timer = setTimeout(() => {
      finish(() =>
        reject(
          new Error(
            `Upload timed out while transferring "${fileName}". Check your connection and click Retry.`
          )
        )
      );
    }, timeoutMs);

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', onOffline, { once: true });
    }

    work().then(
      (result) => finish(() => resolve(result)),
      (err) => finish(() => reject(err))
    );
  });
}

async function uploadResumableToFirebaseStorage(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  file: File,
  fileKey: string,
  mimeType: string,
  onProgress?: (item: UploadProgressItem) => void
): Promise<{ storagePath: string; downloadUrl: string }> {
  const folder = parentType === 'project' ? 'projects' : 'ideas';
  const safeName = sanitizeStorageFileName(file.name);
  const uniquePrefix = `${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
  const storagePath = `users/${ownerId}/${folder}/${parentId}/${uniquePrefix}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const extension = getFileExtension(file.name);

  return new Promise((resolve, reject) => {
    const task: UploadTask = uploadBytesResumable(storageRef, file, {
      contentType: mimeType,
      customMetadata: {
        ownerId,
        parentType,
        parentId,
        originalFileName: file.name.trim().slice(0, LIMITS.FILE_NAME_MAX),
      },
    });

    let canceledByUser = false;

    const entry: ActiveUploadEntry = {
      pause: () => {
        const paused = task.pause();
        if (paused) {
          const snap = task.snapshot;
          const pct =
            snap.totalBytes > 0
              ? Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100))
              : 0;
          onProgress?.({
            fileKey,
            fileName: file.name,
            percent: pct,
            bytesTransferred: snap.bytesTransferred,
            totalBytes: file.size,
            extension,
            status: 'paused',
            storagePath,
          });
        }
        return paused;
      },
      resume: () => {
        const resumed = task.resume();
        if (resumed) {
          const snap = task.snapshot;
          const pct =
            snap.totalBytes > 0
              ? Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100))
              : 0;
          onProgress?.({
            fileKey,
            fileName: file.name,
            percent: pct,
            bytesTransferred: snap.bytesTransferred,
            totalBytes: file.size,
            extension,
            status: 'uploading',
            storagePath,
          });
        }
        return resumed;
      },
      cancel: () => {
        canceledByUser = true;
        return task.cancel();
      },
    };
    activeUploads.set(fileKey, entry);

    task.on(
      'state_changed',
      (snapshot) => {
        const total = snapshot.totalBytes || file.size;
        const pct =
          total > 0
            ? Math.min(99, Math.round((snapshot.bytesTransferred / total) * 100))
            : 0;
        const status: UploadProgressItem['status'] =
          snapshot.state === 'paused' ? 'paused' : 'uploading';
        onProgress?.({
          fileKey,
          fileName: file.name,
          percent: pct,
          bytesTransferred: snapshot.bytesTransferred,
          totalBytes: total,
          extension,
          status,
          storagePath,
        });
      },
      async (err) => {
        activeUploads.delete(fileKey);
        if (canceledByUser || isCanceledError(err)) {
          try {
            await deleteObject(storageRef);
          } catch {
            // Resumable upload aborted before object finalization
          }
        }
        reject(err);
      },
      async () => {
        activeUploads.delete(fileKey);
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({ storagePath, downloadUrl });
        } catch (err) {
          try {
            await deleteObject(storageRef);
          } catch {
            // ignore cleanup failure
          }
          reject(err);
        }
      }
    );
  });
}

async function uploadChunkedToFirestore(
  ownerId: string,
  file: File,
  fileKey: string,
  fileName: string,
  mimeType: string,
  onProgress?: (item: UploadProgressItem) => void
): Promise<{ blobId: string; chunkCount: number }> {
  const extension = getFileExtension(fileName);
  const chunkSize = LIMITS.CHUNK_RAW_BYTES;
  const chunkCount = Math.ceil(file.size / chunkSize);

  if (file.size > LIMITS.FIRESTORE_STORAGE_MAX_BYTES || chunkCount > LIMITS.MAX_CHUNKS) {
    const { projectId, bucketName } = getFirebaseProjectMeta();
    throw new Error(
      `"${fileName}" (${formatBytes(file.size)}) exceeds the ${LIMITS.FIRESTORE_STORAGE_MAX_LABEL} limit of the active Cloud Firestore fallback storage. To upload files up to ${LIMITS.MAX_FILE_SIZE_LABEL}, create bucket "${bucketName || projectId}" on the Firebase Blaze plan and deploy storage.rules.`
    );
  }

  const blobId = generateId('blob');
  let paused = false;
  let canceled = false;
  let bytesTransferred = 0;
  let resumeWaiter: (() => void) | null = null;
  let headerCreated = false;
  const writtenChunkIds: string[] = [];

  const emitProgress = (status: UploadProgressItem['status']) => {
    const pct =
      file.size > 0
        ? Math.min(status === 'done' ? 100 : 99, Math.round((bytesTransferred / file.size) * 100))
        : 0;
    onProgress?.({
      fileKey,
      fileName,
      percent: pct,
      bytesTransferred,
      totalBytes: file.size,
      extension,
      status,
    });
  };

  const waitIfPaused = async () => {
    while (paused && !canceled) {
      await new Promise<void>((resolve) => {
        resumeWaiter = resolve;
      });
    }
    if (canceled) {
      throw makeCanceledError();
    }
  };

  activeUploads.set(fileKey, {
    pause: () => {
      if (paused || canceled) return false;
      paused = true;
      emitProgress('paused');
      return true;
    },
    resume: () => {
      if (!paused || canceled) return false;
      paused = false;
      emitProgress('uploading');
      const notify = resumeWaiter;
      resumeWaiter = null;
      notify?.();
      return true;
    },
    cancel: () => {
      if (canceled) return false;
      canceled = true;
      paused = false;
      const notify = resumeWaiter;
      resumeWaiter = null;
      notify?.();
      return true;
    },
  });

  try {
    emitProgress('uploading');

    // 1. Create blob metadata header document
    await runWithNetworkGuard(
      () =>
        setDoc(doc(db, 'fileBlobs', blobId), {
          ownerId,
          fileName,
          mimeType,
          fileSize: file.size,
          chunkCount,
          createdAt: serverTimestamp(),
        }),
      fileName,
      () => canceled
    );
    headerCreated = true;

    // 2. Slice and upload chunks sequentially with accurate byte progress
    for (let index = 0; index < chunkCount; index++) {
      await waitIfPaused();
      if (canceled) throw makeCanceledError();

      const start = index * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      const sliceBuffer = await file.slice(start, end).arrayBuffer();
      const base64Data = uint8ArrayToBase64(new Uint8Array(sliceBuffer));
      const chunkId = `chunk_${String(index).padStart(4, '0')}`;

      await waitIfPaused();
      if (canceled) throw makeCanceledError();

      await runWithNetworkGuard(
        () =>
          setDoc(doc(db, 'fileBlobs', blobId, 'chunks', chunkId), {
            ownerId,
            index,
            data: base64Data,
          }),
        fileName,
        () => canceled
      );

      writtenChunkIds.push(chunkId);
      bytesTransferred = end;
      if (canceled) throw makeCanceledError();
      emitProgress('uploading');
    }

    return { blobId, chunkCount };
  } catch (err) {
    // Roll back partial blob & chunks only when online so offline errors resolve immediately
    if (headerCreated && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      try {
        for (const chunkId of writtenChunkIds) {
          await deleteDoc(doc(db, 'fileBlobs', blobId, 'chunks', chunkId));
        }
        await deleteDoc(doc(db, 'fileBlobs', blobId));
      } catch {
        // Best-effort cleanup; ignore secondary cleanup error
      }
    }
    throw err;
  } finally {
    activeUploads.delete(fileKey);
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
  const dedupeToken = `${parentType}:${parentId}:${fileKey}`;

  // Prevent duplicate upload when retrying or clicking twice
  const alreadyExists = existingAttachments.some(
    (a) =>
      a.parentType === parentType &&
      a.parentId === parentId &&
      (a.fileKey === fileKey ||
        (a.fileName === file.name.trim() && a.fileSize === file.size))
  );
  if (alreadyExists) {
    throw new Error(`"${file.name}" is already attached to this item.`);
  }

  if (inFlightKeys.has(dedupeToken)) {
    throw new Error(`"${file.name}" is already uploading.`);
  }

  inFlightKeys.add(dedupeToken);

  try {
    const fileName = file.name.trim().slice(0, LIMITS.FILE_NAME_MAX);
    const mimeType = inferMimeType(file);
    const attachmentId = generateId('att');
    const attachmentPath = `attachments/${attachmentId}`;

    onProgress?.({
      fileKey,
      fileName,
      percent: 0,
      bytesTransferred: 0,
      totalBytes: file.size,
      extension,
      status: 'uploading',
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

    const backendStatus = await checkStorageBackendStatus();
    let backendUsed: StorageBackend = 'firebase_storage';
    let storagePath = '';
    let downloadUrl = '';
    let blobId = '';
    let chunkCount = 0;

    const runFallback = async (): Promise<void> => {
      backendUsed = 'firestore_chunks';
      const result = await uploadChunkedToFirestore(
        ownerId,
        file,
        fileKey,
        fileName,
        mimeType,
        onProgress
      );
      blobId = result.blobId;
      chunkCount = result.chunkCount;
    };

    try {
      if (backendStatus.bucketProvisioned) {
        try {
          const result = await uploadResumableToFirebaseStorage(
            ownerId,
            parentType,
            parentId,
            file,
            fileKey,
            mimeType,
            onProgress
          );
          storagePath = result.storagePath;
          downloadUrl = result.downloadUrl;
          backendUsed = 'firebase_storage';
        } catch (storageErr) {
          const parsed = extractStorageServerError(storageErr);
          if (parsed.isBucketMissing) {
            cachedBackendStatus = buildStatus(false);
            await runFallback();
          } else {
            throw storageErr;
          }
        }
      } else {
        await runFallback();
      }
    } catch (uploadErr) {
      const canceled = isCanceledError(uploadErr);
      const friendly = formatStorageUploadError(uploadErr, fileName);
      onProgress?.({
        fileKey,
        fileName,
        percent: 0,
        bytesTransferred: 0,
        totalBytes: file.size,
        extension,
        status: canceled ? 'canceled' : 'error',
        error: friendly,
      });
      throw new Error(friendly);
    }

    // Write attachment metadata ONLY after the file upload fully succeeds
    try {
      await runWithNetworkGuard(
        () =>
          setDoc(doc(db, 'attachments', attachmentId), {
            ownerId,
            parentType,
            parentId,
            storageBackend: backendUsed,
            storagePath,
            downloadUrl,
            blobId,
            fileKey,
            fileName,
            mimeType,
            fileSize: file.size,
            chunkCount,
            createdAt: serverTimestamp(),
          }),
        fileName,
        () => false
      );
    } catch (error) {
      // Remove orphaned Storage object or Firestore blob if metadata creation fails
      if (backendUsed === 'firebase_storage' && storagePath) {
        try {
          await deleteObject(ref(storage, storagePath));
        } catch {
          // ignore cleanup failure
        }
      } else if (blobId) {
        try {
          await deleteFileBlobAndChunks(ownerId, blobId);
        } catch {
          // ignore cleanup failure
        }
      }
      const friendly = formatStorageUploadError(error, fileName);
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

    onProgress?.({
      fileKey,
      fileName,
      percent: 100,
      bytesTransferred: file.size,
      totalBytes: file.size,
      extension,
      status: 'done',
      storagePath: storagePath || undefined,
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

  const uniqueFiles: File[] = [];
  const seenKeys = new Set<string>();
  for (const file of files) {
    const fileKey = buildFileKey(file);
    const dedupeToken = `${parentType}:${parentId}:${fileKey}`;
    const alreadyExists = existingAttachments.some(
      (a) =>
        a.parentType === parentType &&
        a.parentId === parentId &&
        (a.fileKey === fileKey ||
          (a.fileName === file.name.trim() && a.fileSize === file.size))
    );
    if (alreadyExists) {
      failed.push({ file, error: `"${file.name}" is already attached to this item.` });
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
          parentId,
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

export async function linkExistingAttachmentToParent(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  sourceAttachment: Attachment
): Promise<string> {
  const attachmentId = generateId('att');
  const path = `attachments/${attachmentId}`;
  const backend =
    sourceAttachment.storageBackend ??
    (sourceAttachment.downloadUrl ? 'firebase_storage' : 'firestore_chunks');

  try {
    await setDoc(doc(db, 'attachments', attachmentId), {
      ownerId,
      parentType,
      parentId,
      storageBackend: backend,
      storagePath: sourceAttachment.storagePath ?? '',
      downloadUrl: sourceAttachment.downloadUrl ?? '',
      blobId: sourceAttachment.blobId ?? '',
      fileKey:
        sourceAttachment.fileKey ??
        `${sourceAttachment.fileName}__${sourceAttachment.fileSize}`,
      fileName: sourceAttachment.fileName,
      mimeType: sourceAttachment.mimeType,
      fileSize: sourceAttachment.fileSize,
      chunkCount: sourceAttachment.chunkCount ?? 0,
      createdAt: serverTimestamp(),
    });
    return attachmentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAttachmentBlob(
  _ownerId: string,
  attachment: Attachment
): Promise<{ blob?: Blob; directUrl?: string }> {
  // Primary path: return direct Firebase Cloud Storage download URL so huge files stream directly without loading into RAM
  if (
    attachment.storageBackend === 'firebase_storage' ||
    attachment.storagePath
  ) {
    if (attachment.downloadUrl) {
      return { directUrl: attachment.downloadUrl };
    }
    if (attachment.storagePath) {
      const freshUrl = await getDownloadURL(ref(storage, attachment.storagePath));
      return { directUrl: freshUrl };
    }
  }

  // Active & backward-compatible read path for Firestore chunked attachments (up to 20 MB)
  if (!attachment.blobId) {
    throw new Error(`Attachment "${attachment.fileName}" has no accessible storage reference.`);
  }

  if (attachment.fileSize > LIMITS.FIRESTORE_STORAGE_MAX_BYTES) {
    throw new Error(
      `Cannot load "${attachment.fileName}" (${formatBytes(attachment.fileSize)}) from Firestore chunks (max ${LIMITS.FIRESTORE_STORAGE_MAX_LABEL}).`
    );
  }

  const chunksPath = `fileBlobs/${attachment.blobId}/chunks`;
  try {
    const q = query(collection(db, 'fileBlobs', attachment.blobId, 'chunks'));
    const snap = await getDocs(q);
    const chunks = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    if (chunks.length === 0) {
      throw new Error('File content could not be found in storage.');
    }
    if (attachment.chunkCount > 0 && chunks.length < attachment.chunkCount) {
      throw new Error(
        `File "${attachment.fileName}" is incomplete (${chunks.length}/${attachment.chunkCount} chunks found).`
      );
    }

    const arrays = chunks.map((c) => base64ToUint8Array(c.data));
    const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
    const merged = new Uint8Array(totalLength);
    let offset = 0;
    for (const arr of arrays) {
      merged.set(arr, offset);
      offset += arr.length;
    }

    return {
      blob: new Blob([merged], {
        type: attachment.mimeType || 'application/octet-stream',
      }),
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('File content could not be found') ||
        error.message.includes('is incomplete'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, chunksPath);
  }
}

export async function deleteAttachmentRecord(
  ownerId: string,
  attachment: Attachment,
  allAttachments: Attachment[]
): Promise<void> {
  const path = `attachments/${attachment.id}`;
  try {
    await deleteDoc(doc(db, 'attachments', attachment.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  if (
    (attachment.storageBackend === 'firebase_storage' || attachment.storagePath) &&
    attachment.storagePath
  ) {
    const otherRefs = allAttachments.filter(
      (a) => a.id !== attachment.id && a.storagePath === attachment.storagePath
    );
    if (otherRefs.length === 0) {
      try {
        await deleteObject(ref(storage, attachment.storagePath));
      } catch {
        // Ignore if already deleted in Storage
      }
    }
    return;
  }

  if (attachment.blobId) {
    const otherRefs = allAttachments.filter(
      (a) => a.id !== attachment.id && a.blobId === attachment.blobId
    );
    if (otherRefs.length === 0) {
      await deleteFileBlobAndChunks(ownerId, attachment.blobId);
    }
  }
}

async function deleteFileBlobAndChunks(
  _ownerId: string,
  blobId: string
): Promise<void> {
  const chunksPath = `fileBlobs/${blobId}/chunks`;
  try {
    const q = query(collection(db, 'fileBlobs', blobId, 'chunks'));
    const snap = await getDocs(q);
    for (const chunkDoc of snap.docs) {
      await deleteDoc(doc(db, 'fileBlobs', blobId, 'chunks', chunkDoc.id));
    }
    await deleteDoc(doc(db, 'fileBlobs', blobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chunksPath);
  }
}
