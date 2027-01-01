import firebaseConfig from '../../firebase-applet-config.json';
import { app, db, storage } from '../firebase';

export type StartupStepId =
  | 'app_launch'
  | 'splash_screen'
  | 'logo_animation'
  | 'initialization'
  | 'storage_initialization'
  | 'data_loading'
  | 'readiness_check'
  | 'dashboard_transition';

export type StartupPhase =
  | 'launching'
  | 'initializing'
  | 'storage'
  | 'loading_data'
  | 'verifying'
  | 'transitioning'
  | 'ready'
  | 'error';

export type SplashStagePhase = StartupPhase;

export interface StartupStepDefinition {
  id: StartupStepId;
  index: number; // 1-based (1..8)
  label: string;
  message: string;
}

export const STARTUP_STEPS: readonly StartupStepDefinition[] = [
  {
    id: 'app_launch',
    index: 1,
    label: 'App Launch',
    message: 'Starting D Hub Studios...',
  },
  {
    id: 'splash_screen',
    index: 2,
    label: 'Splash Screen',
    message: 'Preparing studio canvas...',
  },
  {
    id: 'logo_animation',
    index: 3,
    label: 'Logo Animation',
    message: 'Opening your personal workspace...',
  },
  {
    id: 'initialization',
    index: 4,
    label: 'Initialization',
    message: 'Loading configuration and essential services...',
  },
  {
    id: 'storage_initialization',
    index: 5,
    label: 'Storage Initialization',
    message: 'Initializing Firebase and local storage...',
  },
  {
    id: 'data_loading',
    index: 6,
    label: 'Data Loading',
    message: 'Loading projects, ideas, files, and metadata...',
  },
  {
    id: 'readiness_check',
    index: 7,
    label: 'Readiness Check',
    message: 'Verifying workspace readiness...',
  },
  {
    id: 'dashboard_transition',
    index: 8,
    label: 'Dashboard Transition',
    message: 'Ready to launch',
  },
] as const;

export const TOTAL_STARTUP_STEPS = STARTUP_STEPS.length;

/**
 * Duration of the compositor-only exit crossfade into the dashboard.
 * This never delays data loading — it only coordinates the visual handoff
 * after all essential initialization and readiness checks have succeeded.
 */
export const SPLASH_EXIT_DURATION_MS = 380;

/**
 * Safety timeout for initial Firestore snapshot resolution so an unreachable
 * network surfaces a clear Retry state instead of hanging indefinitely.
 */
export const DATA_LOAD_TIMEOUT_MS = 15000;

export interface StartupEnvironmentInfo {
  launchedAtMs: number;
  isStandalonePwa: boolean;
  isOnline: boolean;
  prefersReducedMotion: boolean;
}

export interface FirebaseConfigCheckResult {
  ok: boolean;
  missingFields: string[];
}

export interface LocalStorageProbeResult {
  available: boolean;
  error?: string;
}

export interface StorageServicesCheckResult {
  ok: boolean;
  firebaseAppReady: boolean;
  firestoreReady: boolean;
  cloudStorageReady: boolean;
  error?: string;
}

export interface DataLoadingSources {
  projects: boolean;
  ideas: boolean;
  attachments: boolean;
  activities: boolean;
  trash: boolean;
  studioScenes: boolean;
  workspaceSettings: boolean;
}

export interface ReadinessCheckInput {
  configValid: boolean;
  servicesInitialized: boolean;
  storageReady: boolean;
  dataSources: DataLoadingSources;
  logoAnimated: boolean;
}

export interface ReadinessCheckResult {
  ready: boolean;
  failedChecks: string[];
}

export function getStartupStep(id: StartupStepId): StartupStepDefinition {
  return STARTUP_STEPS.find((s) => s.id === id) ?? STARTUP_STEPS[0];
}

export function detectLaunchEnvironment(): StartupEnvironmentInfo {
  const launchedAtMs =
    typeof performance !== 'undefined' ? performance.now() : Date.now();

  if (typeof window === 'undefined') {
    return {
      launchedAtMs,
      isStandalonePwa: false,
      isOnline: true,
      prefersReducedMotion: false,
    };
  }

  const standaloneMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as { standalone?: boolean }).standalone);

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    launchedAtMs,
    isStandalonePwa: Boolean(standaloneMedia || iosStandalone),
    isOnline:
      typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    prefersReducedMotion,
  };
}

export function validateFirebaseConfig(): FirebaseConfigCheckResult {
  const requiredKeys = [
    'apiKey',
    'projectId',
    'firestoreDatabaseId',
    'storageBucket',
    'appId',
  ] as const;

  const missingFields: string[] = [];
  for (const key of requiredKeys) {
    const val = (firebaseConfig as Record<string, unknown>)[key];
    if (typeof val !== 'string' || val.trim().length === 0) {
      missingFields.push(key);
    }
  }

  return {
    ok: missingFields.length === 0,
    missingFields,
  };
}

export function probeLocalStorage(): LocalStorageProbeResult {
  if (typeof window === 'undefined') {
    return { available: false, error: 'Browser window unavailable' };
  }
  const probeKey = '__dhub_startup_probe__';
  try {
    window.localStorage.setItem(probeKey, '1');
    const read = window.localStorage.getItem(probeKey);
    window.localStorage.removeItem(probeKey);
    return { available: read === '1' };
  } catch (err) {
    return {
      available: false,
      error:
        err instanceof Error
          ? err.message
          : 'Local storage is unavailable in this browsing context.',
    };
  }
}

export function verifyStorageServices(): StorageServicesCheckResult {
  try {
    const firebaseAppReady = Boolean(app?.name && app?.options?.projectId);
    const firestoreReady = Boolean(db && db.app === app);
    const cloudStorageReady = Boolean(
      storage && storage.app === app && app?.options?.storageBucket
    );

    if (!firebaseAppReady) {
      return {
        ok: false,
        firebaseAppReady,
        firestoreReady,
        cloudStorageReady,
        error: 'Firebase application failed to initialize.',
      };
    }

    if (!firestoreReady) {
      return {
        ok: false,
        firebaseAppReady,
        firestoreReady,
        cloudStorageReady,
        error: 'Cloud Firestore database service is not ready.',
      };
    }

    if (!cloudStorageReady) {
      return {
        ok: false,
        firebaseAppReady,
        firestoreReady,
        cloudStorageReady,
        error: 'Firebase Cloud Storage bucket is not configured.',
      };
    }

    return {
      ok: true,
      firebaseAppReady,
      firestoreReady,
      cloudStorageReady,
    };
  } catch (err) {
    return {
      ok: false,
      firebaseAppReady: false,
      firestoreReady: false,
      cloudStorageReady: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to verify Firebase storage services.',
    };
  }
}

export function createInitialDataLoadingSources(): DataLoadingSources {
  return {
    projects: false,
    ideas: false,
    attachments: false,
    activities: false,
    trash: false,
    studioScenes: false,
    workspaceSettings: false,
  };
}

export function countResolvedDataSources(sources: DataLoadingSources): {
  resolved: number;
  total: number;
  allLoaded: boolean;
} {
  const values = Object.values(sources);
  const resolved = values.filter(Boolean).length;
  const total = values.length;
  return { resolved, total, allLoaded: resolved === total };
}

/**
 * Computes real startup progress (0..100) from actual completed milestones.
 * Zero timer simulation — progress moves strictly when real work finishes.
 */
export function computeRealStartupProgress(
  stepId: StartupStepId,
  dataSources: DataLoadingSources
): number {
  switch (stepId) {
    case 'app_launch':
      return 6;
    case 'splash_screen':
      return 12;
    case 'logo_animation':
      return 20;
    case 'initialization':
      return 32;
    case 'storage_initialization':
      return 46;
    case 'data_loading': {
      const { resolved, total } = countResolvedDataSources(dataSources);
      const fraction = total > 0 ? resolved / total : 0;
      return Math.round(48 + fraction * 38);
    }
    case 'readiness_check':
      return 92;
    case 'dashboard_transition':
      return 100;
  }
}

export function buildDataLoadingMessage(sources: DataLoadingSources): string {
  const pending: string[] = [];
  if (!sources.projects) pending.push('projects');
  if (!sources.ideas) pending.push('ideas');
  if (!sources.attachments) pending.push('files');
  if (!sources.studioScenes) pending.push('3D scenes');
  if (!sources.workspaceSettings) pending.push('metadata');
  if (!sources.activities && pending.length < 2) pending.push('activity');
  if (!sources.trash && pending.length < 2) pending.push('archive');

  if (pending.length === 0) {
    return 'All workspace data loaded';
  }
  if (pending.length === 1) {
    return `Loading saved ${pending[0]}...`;
  }
  if (pending.length === 2) {
    return `Loading ${pending[0]} and ${pending[1]}...`;
  }
  return `Loading ${pending[0]}, ${pending[1]}, and ${pending[2]}...`;
}

export function runReadinessCheck(
  input: ReadinessCheckInput
): ReadinessCheckResult {
  const failedChecks: string[] = [];
  if (!input.configValid) failedChecks.push('Application configuration');
  if (!input.servicesInitialized) failedChecks.push('Essential services');
  if (!input.storageReady) failedChecks.push('Storage services');
  if (!input.dataSources.projects) failedChecks.push('Projects data');
  if (!input.dataSources.ideas) failedChecks.push('Ideas data');
  if (!input.dataSources.attachments) failedChecks.push('Files metadata');
  if (!input.dataSources.activities) failedChecks.push('Activity history');
  if (!input.dataSources.trash) failedChecks.push('Trash archive');
  if (!input.dataSources.studioScenes) failedChecks.push('3D Studio scenes');
  if (!input.logoAnimated) failedChecks.push('Startup transition');

  return {
    ready: failedChecks.length === 0,
    failedChecks,
  };
}
