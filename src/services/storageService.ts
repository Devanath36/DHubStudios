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

function formatStorageUploadError(err: unknown, fileName: string): string {
  const code = (err as { code?: string })?.code?.toLowerCase() ?? '';
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (code === 'storage/canceled') {
    return `Upload canceled for "${fileName}". No incomplete attachment was saved.`;
  }
  if (code === 'storage/quota-exceeded' || lower.includes('quota')) {
    return 'Firebase Cloud Storage quota exceeded. Verify your Firebase Blaze billing plan and bucket quota in Firebase Console.';
  }
  if (code === 'storage/bucket-not-found' || lower.includes('bucket')) {
    return 'Firebase Cloud Storage bucket is not provisioned yet. Enable Storage in Firebase Console and deploy storage.rules.';
  }
  if (code === 'storage/unauthenticated') {
    return 'Storage access requires deployed personal-mode storage.rules. Run firebase deploy --only storage and retry.';
  }
  if (code === 'storage/unauthorized') {
    return 'Storage permission denied. Ensure storage.rules is deployed for personal workspace uploads.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return `Network interruption exceeded retry limits while uploading "${fileName}". Check your connection and click Retry.`;
  }
  if (lower.includes('cors') || lower.includes('network')) {
    return `Network or CORS error uploading "${fileName}". Confirm Firebase Storage CORS and bucket provisioning.`;
  }
  if (rawMessage.includes('exceeds') || rawMessage.includes('already attached') || rawMessage.includes('already uploading') || rawMessage.includes('not a supported')) {
    return rawMessage;
  }
  return `Failed to upload "${fileName}": ${rawMessage}`;
}

// Active resumable upload tasks keyed by fileKey so pause/resume/cancel work across UI views
interface ActiveUploadEntry {
  task: UploadTask;
  storagePath: string;
  fileKey: string;
  fileName: string;
  totalBytes: number;
  extension: string;
  onProgress?: (item: UploadProgressItem) => void;
  canceledByUser: boolean;
}

const activeUploads = new Map<string, ActiveUploadEntry>();
const inFlightKeys = new Set<string>();

export function pauseUpload(fileKey: string): boolean {
  const entry = activeUploads.get(fileKey);
  if (!entry) return false;
  const paused = entry.task.pause();
  if (paused) {
    const snap = entry.task.snapshot;
    const pct =
      snap.totalBytes > 0
        ? Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100))
        : 0;
    entry.onProgress?.({
      fileKey: entry.fileKey,
      fileName: entry.fileName,
      percent: pct,
      bytesTransferred: snap.bytesTransferred,
      totalBytes: entry.totalBytes,
      extension: entry.extension,
      status: 'paused',
      storagePath: entry.storagePath,
    });
  }
  return paused;
}

export function resumeUpload(fileKey: string): boolean {
  const entry = activeUploads.get(fileKey);
  if (!entry) return false;
  const resumed = entry.task.resume();
  if (resumed) {
    const snap = entry.task.snapshot;
    const pct =
      snap.totalBytes > 0
        ? Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100))
        : 0;
    entry.onProgress?.({
      fileKey: entry.fileKey,
      fileName: entry.fileName,
      percent: pct,
      bytesTransferred: snap.bytesTransferred,
      totalBytes: entry.totalBytes,
      extension: entry.extension,
      status: 'uploading',
      storagePath: entry.storagePath,
    });
  }
  return resumed;
}

export function cancelUpload(fileKey: string): boolean {
  const entry = activeUploads.get(fileKey);
  if (!entry) return false;
  entry.canceledByUser = true;
  return entry.task.cancel();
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
    const task = uploadBytesResumable(storageRef, file, {
      contentType: mimeType,
      customMetadata: {
        ownerId,
        parentType,
        parentId,
        originalFileName: file.name.trim().slice(0, LIMITS.FILE_NAME_MAX),
      },
    });

    const entry: ActiveUploadEntry = {
      task,
      storagePath,
      fileKey,
      fileName: file.name,
      totalBytes: file.size,
      extension,
      onProgress,
      canceledByUser: false,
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
        // Best-effort cleanup of any partial object on abort/cancellation
        if (entry.canceledByUser || (err as { code?: string })?.code === 'storage/canceled') {
          try {
            await deleteObject(storageRef);
          } catch {
            // Resumable upload was aborted before object finalization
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
          // Avoid leaving an orphaned object if metadata URL lookup fails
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

    let storagePath = '';
    let downloadUrl = '';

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
    } catch (storageErr) {
      const code = (storageErr as { code?: string })?.code?.toLowerCase() ?? '';
      const friendly = formatStorageUploadError(storageErr, fileName);
      onProgress?.({
        fileKey,
        fileName,
        percent: 0,
        bytesTransferred: 0,
        totalBytes: file.size,
        extension,
        status: code === 'storage/canceled' ? 'canceled' : 'error',
        error: friendly,
      });
      throw new Error(friendly);
    }

    // Write attachment metadata ONLY after the Cloud Storage resumable upload fully succeeds
    try {
      await setDoc(doc(db, 'attachments', attachmentId), {
        ownerId,
        parentType,
        parentId,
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
      // Remove orphaned Storage object if Firestore metadata creation fails
      try {
        await deleteObject(ref(storage, storagePath));
      } catch {
        // ignore cleanup failure
      }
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

  // Mark all files queued upfront so the user immediately sees the full queue
  for (const file of files) {
    onProgress?.({
      fileKey: buildFileKey(file),
      fileName: file.name,
      percent: 0,
      bytesTransferred: 0,
      totalBytes: file.size,
      extension: getFileExtension(file.name),
      status: 'queued',
    });
  }

  const workerCount = Math.max(1, Math.min(concurrency, files.length));
  let cursor = 0;

  async function runWorker(): Promise<void> {
    while (cursor < files.length) {
      const currentIndex = cursor++;
      const file = files[currentIndex];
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
  ownerId: string,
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

  // Backward-compatible read path for legacy <= 4 MB attachments stored in Firestore chunks
  if (!attachment.blobId) {
    throw new Error(`Attachment "${attachment.fileName}" has no accessible storage reference.`);
  }

  if (attachment.fileSize > LIMITS.LEGACY_FIRESTORE_CHUNK_MAX_BYTES) {
    throw new Error(
      `Cannot stream "${attachment.fileName}" (${formatBytes(attachment.fileSize)}) from legacy Firestore chunks.`
    );
  }

  const chunksPath = `fileBlobs/${attachment.blobId}/chunks`;
  try {
    const q = query(
      collection(db, 'fileBlobs', attachment.blobId, 'chunks')
    );
    const snap = await getDocs(q);
    const chunks = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    if (chunks.length === 0) {
      throw new Error('File content could not be found in storage.');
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
      error.message.includes('File content could not be found')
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

  // Delete underlying storage object / blob only if no other attachment references it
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
  ownerId: string,
  blobId: string
): Promise<void> {
  const chunksPath = `fileBlobs/${blobId}/chunks`;
  try {
    const q = query(
      collection(db, 'fileBlobs', blobId, 'chunks')
    );
    const snap = await getDocs(q);
    for (const chunkDoc of snap.docs) {
      await deleteDoc(doc(db, 'fileBlobs', blobId, 'chunks', chunkDoc.id));
    }
    await deleteDoc(doc(db, 'fileBlobs', blobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chunksPath);
  }
}
