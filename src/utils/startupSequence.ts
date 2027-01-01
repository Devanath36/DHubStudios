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
  | 'zoom_in'
  | 'initializing'
  | 'storage'
  | 'loading_data'
  | 'verifying'
  | 'transitioning'
  | 'ready'
  | 'error';

export type SplashStagePhase = StartupPhase;

export type CinematicStage =
  | 'launch'
  | 'zoom_in'
  | 'initializing'
  | 'transition'
  | 'reveal';

export interface StartupStepDefinition {
  id: StartupStepId;
  index: number; // 1-based (1..8)
  label: string;
  message: string;
}

/**
 * Exact 8 sequential Stage 3 initialization messages.
 */
export const CINEMATIC_INIT_MESSAGES = [
  'Launching D Hub Studio...',
  'Initializing Application...',
  'Initializing Core Systems...',
  'Preparing Workspace...',
  'Loading Project Resources...',
  'Loading Creative Studio...',
  'Preparing Your Dashboard...',
  'Almost Ready...',
] as const;

export const STARTUP_STEPS: readonly StartupStepDefinition[] = [
  {
    id: 'app_launch',
    index: 1,
    label: 'Application Launch',
    message: CINEMATIC_INIT_MESSAGES[0],
  },
  {
    id: 'splash_screen',
    index: 2,
    label: 'Application Initialization',
    message: CINEMATIC_INIT_MESSAGES[1],
  },
  {
    id: 'logo_animation',
    index: 3,
    label: 'Core Systems',
    message: CINEMATIC_INIT_MESSAGES[2],
  },
  {
    id: 'initialization',
    index: 4,
    label: 'Workspace Preparation',
    message: CINEMATIC_INIT_MESSAGES[3],
  },
  {
    id: 'storage_initialization',
    index: 5,
    label: 'Project Resources',
    message: CINEMATIC_INIT_MESSAGES[4],
  },
  {
    id: 'data_loading',
    index: 6,
    label: 'Creative Studio',
    message: CINEMATIC_INIT_MESSAGES[5],
  },
  {
    id: 'readiness_check',
    index: 7,
    label: 'Dashboard Preparation',
    message: CINEMATIC_INIT_MESSAGES[6],
  },
  {
    id: 'dashboard_transition',
    index: 8,
    label: 'Dashboard Transition',
    message: CINEMATIC_INIT_MESSAGES[7],
  },
] as const;

export const TOTAL_STARTUP_STEPS = STARTUP_STEPS.length;

/**
 * Cinematic 5-stage launch timing (nominal total ~11.8s zoom-through, ~12.4s settled reveal).
 * Real initialization runs immediately in parallel from t = 0.
 * Stage 3 NEVER advances to "Almost Ready..." or Stage 4 until real readiness succeeds.
 */
export const STAGE1_LAUNCH_MS = 1600;
export const STAGE2_ZOOM_IN_MS = 2000;
export const STAGE3_STEP_MS = 900;
export const STAGE4_TRANSITION_MS = 950;
export const STAGE5_REVEAL_MS = 650;

/**
 * Kept exported for backward compatibility with transition timing references.
 */
export const SPLASH_EXIT_DURATION_MS = STAGE4_TRANSITION_MS;

/**
 * Safety timeout for initial Firestore snapshot resolution so an unreachable
 * network surfaces a clear Retry state instead of hanging indefinitely.
 */
export const DATA_LOAD_TIMEOUT_MS = 20000;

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
 * Checks whether the real readiness gate for a given Stage 3 message index (0..7)
 * has actually been satisfied.
 */
export function isInitStepGateSatisfied(
  messageIndex: number,
  checks: {
    configValid: boolean;
    servicesInitialized: boolean;
    storageReady: boolean;
    dataSources: DataLoadingSources;
  }
): boolean {
  const { allLoaded } = countResolvedDataSources(checks.dataSources);
  if (messageIndex <= 0) return true; // Launching D Hub Studio...
  if (messageIndex === 1) return checks.configValid; // Initializing Application...
  if (messageIndex === 2) return checks.servicesInitialized; // Initializing Core Systems...
  if (messageIndex === 3) return checks.storageReady; // Preparing Workspace...
  if (messageIndex === 4) return checks.storageReady; // Loading Project Resources...
  if (messageIndex === 5) return checks.storageReady; // Loading Creative Studio...
  if (messageIndex === 6) return checks.storageReady; // Preparing Your Dashboard...
  return (
    checks.configValid &&
    checks.servicesInitialized &&
    checks.storageReady &&
    allLoaded
  ); // Almost Ready... strictly requires every real source loaded!
}

/**
 * Returns the honest maximum allowed visual progress percentage grounded in real
 * readiness milestones (never reports 100% until all real data & checks succeed).
 */
export function computeCinematicProgress(
  stage: CinematicStage,
  initStepIndex: number,
  checks: {
    configValid: boolean;
    servicesInitialized: boolean;
    storageReady: boolean;
    dataSources: DataLoadingSources;
  }
): number {
  const { resolved, total, allLoaded } = countResolvedDataSources(
    checks.dataSources
  );
  const dataFraction = total > 0 ? resolved / total : 0;

  if (stage === 'launch') return Math.round(4 + dataFraction * 4);
  if (stage === 'zoom_in') return Math.round(12 + dataFraction * 6);
  if (stage === 'transition' || stage === 'reveal') return 100;

  // Stage 3: Blend step pacing with genuine data loading ratio
  const stepBase = 20 + ((Math.min(7, Math.max(0, initStepIndex)) + 1) / 8) * 68;
  const realCeiling = allLoaded
    ? 98
    : checks.storageReady
      ? Math.round(52 + dataFraction * 38)
      : checks.servicesInitialized
        ? 44
        : checks.configValid
          ? 30
          : 22;

  if (initStepIndex === 7 && allLoaded) {
    return 98;
  }
  return Math.min(realCeiling, Math.round(stepBase));
}

/**
 * Computes real startup progress (0..100) from actual completed milestones.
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

export function buildPendingDataNote(sources: DataLoadingSources): string {
  const pending: string[] = [];
  if (!sources.projects) pending.push('projects');
  if (!sources.ideas) pending.push('ideas');
  if (!sources.attachments) pending.push('files');
  if (!sources.studioScenes) pending.push('3D scenes');
  if (!sources.workspaceSettings) pending.push('metadata');
  if (!sources.activities && pending.length < 2) pending.push('activity');
  if (!sources.trash && pending.length < 2) pending.push('archive');

  if (pending.length === 0) return '';
  if (pending.length === 1) return `Still syncing ${pending[0]}...`;
  if (pending.length === 2) return `Still syncing ${pending[0]} and ${pending[1]}...`;
  return `Still syncing ${pending[0]}, ${pending[1]}, and ${pending[2]}...`;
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
