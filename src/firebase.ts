import { initializeApp } from 'firebase/app';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const rawDatabaseId = (
  firebaseConfig as { firestoreDatabaseId?: string }
).firestoreDatabaseId?.trim();

export const firestoreDatabaseId = rawDatabaseId || '';

if (!firestoreDatabaseId) {
  console.error(
    'Firebase configuration error: missing "firestoreDatabaseId" in firebase-applet-config.json. Restore the project database ID (or "(default)" if using the default database).'
  );
}

export const app = initializeApp(firebaseConfig);
export const db = firestoreDatabaseId
  ? getFirestore(app, firestoreDatabaseId)
  : getFirestore(app);
export const storage = getStorage(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  workspaceMode: 'personal';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    workspaceMode: 'personal',
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface ConnectionCheckResult {
  ok: boolean;
  reachable: boolean;
  offline: boolean;
  error?: string;
}

let cachedConnectionResult: ConnectionCheckResult | null = null;

function isOfflineErrorMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('client is offline') ||
    lower.includes('unavailable') ||
    lower.includes('failed to fetch') ||
    lower.includes('network')
  );
}

function isReachableFirestoreError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const message =
    'message' in error ? String((error as { message?: unknown }).message ?? '') : '';
  const lower = message.toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'not-found' ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('no document to update')
  );
}

export async function testConnection(options?: {
  force?: boolean;
}): Promise<ConnectionCheckResult> {
  if (cachedConnectionResult && !options?.force) {
    return cachedConnectionResult;
  }

  const browserOffline =
    typeof navigator !== 'undefined' && navigator.onLine === false;

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    cachedConnectionResult = { ok: true, reachable: true, offline: false };
    return cachedConnectionResult;
  } catch (error) {
    if (isReachableFirestoreError(error)) {
      cachedConnectionResult = { ok: true, reachable: true, offline: false };
      return cachedConnectionResult;
    }

    const message = error instanceof Error ? error.message : String(error);
    const offline = browserOffline || isOfflineErrorMessage(message);

    if (offline) {
      console.error('Please check your Firebase configuration: client is offline.');
    }

    cachedConnectionResult = {
      ok: false,
      reachable: false,
      offline,
      error: message,
    };
    return cachedConnectionResult;
  }
}
