import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  Archive,
  BarChart3,
  Box,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DatabaseBackup,
  FolderKanban,
  History,
  Info,
  Kanban,
  Layers,
  LayoutDashboard,
  Lightbulb,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActivityRecord,
  Attachment,
  Idea,
  IdeaFormInput,
  NavSection,
  Project,
  ProjectFormInput,
  ProjectStatus,
  ToastMessage,
  TrashRecord,
  UploadProgressItem,
  WorkspaceLandingSection,
} from './types';
import { StudioSceneRecord } from './types/studio';
import {
  loadAudioFeedbackSettings,
  playFeedbackSound,
} from './services/audioFeedbackService';
import { subscribeStudioScenes } from './services/studioSceneService';
import { testConnection } from './firebase';
import {
  DEFAULT_PERSONAL_WORKSPACE_NAME,
  PERSONAL_OWNER_ID,
  loadPersonalDisplayName,
} from './config/workspace';
import {
  createProject,
  subscribeProjects,
  updateProject,
  updateProjectProgress,
  updateProjectStatus,
} from './services/projectService';
import {
  createIdea,
  subscribeIdeas,
  updateIdea,
} from './services/ideaService';
import {
  buildFileKey,
  cancelUpload,
  deleteAttachmentRecord,
  pauseUpload,
  resumeUpload,
  subscribeAttachments,
  uploadAttachment,
  uploadAttachmentsWithConcurrency,
} from './services/storageService';
import { subscribeActivities } from './services/activityService';
import {
  clearAllTrash,
  moveIdeaToTrash,
  moveProjectToTrash,
  permanentlyDeleteTrashItem,
  restoreFromTrash,
  subscribeTrash,
} from './services/trashService';
import {
  clampProgress,
  getDisplayProgress,
  getFileExtension,
  getFriendlyErrorMessage,
  validateFileForUpload,
} from './utils/validation';
import { ThemeToggle } from './components/ThemeToggle';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DHubLogo } from './components/DHubLogo';
import { FooterCopyright } from './components/FooterCopyright';
import { SplashScreen, SplashStagePhase } from './components/SplashScreen';
import { SettingsProfileView } from './components/SettingsProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { MilestoneConfettiOverlay } from './components/MilestoneConfettiOverlay';
import {
  DATA_LOAD_TIMEOUT_MS,
  DataLoadingSources,
  SPLASH_EXIT_DURATION_MS,
  StartupStepId,
  buildDataLoadingMessage,
  computeRealStartupProgress,
  countResolvedDataSources,
  createInitialDataLoadingSources,
  detectLaunchEnvironment,
  getStartupStep,
  probeLocalStorage,
  runReadinessCheck,
  validateFirebaseConfig,
  verifyStorageServices,
} from './utils/startupSequence';
import { loadPrimaryWorkspaceSettings } from './services/workspaceSettingsService';
import { DashboardView } from './components/DashboardView';
import { ProjectOverviewView } from './components/ProjectOverviewView';
import { ProjectUpdatesView } from './components/ProjectUpdatesView';
import { TasksActivitiesView } from './components/TasksActivitiesView';
import { ReportsAnalyticsView } from './components/ReportsAnalyticsView';
import { ProjectsListView } from './components/ProjectsListView';
import { ProjectsTimelineView } from './components/ProjectsTimelineView';
import { ProjectDetailView } from './components/ProjectDetailView';
import { ProjectFormModal } from './components/ProjectFormModal';
import { IdeasListView } from './components/IdeasListView';
import { IdeaDetailView } from './components/IdeaDetailView';
import { IdeaFormModal } from './components/IdeaFormModal';
import { ProjectCalendarView } from './components/ProjectCalendarView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { KanbanBoardView } from './components/KanbanBoardView';
import { BackupRestoreView } from './components/BackupRestoreView';
import { TrashView } from './components/TrashView';
import { StudioView } from './components/StudioView';

interface NavGroupItem {
  id: NavSection;
  label: string;
  count?: number;
  icon: React.ComponentType<{ className?: string }>;
}

const VALID_NAV_SECTIONS = new Set<NavSection>([
  'dashboard',
  'project_overview',
  'project_updates',
  'ideas',
  'projects_all',
  'kanban',
  'projects_timeline',
  'calendar',
  'tasks_activities',
  'reports_analytics',
  'projects_completed',
  'projects_in_progress',
  'projects_upcoming',
  'projects_archived',
  'projects_dropped',
  'settings_profile',
  'settings_security',
  'settings_sessions',
  'settings_permissions',
  'settings_about',
  'backup',
  'trash',
  'studio_3d',
]);

function parseHashNav(): NavSection | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (raw === 'settings') return 'settings_profile';
  if (raw === 'settings_security' || raw === 'settings_sessions') return 'settings_profile';
  if (raw === 'profile') return 'settings_profile';
  if (raw === 'permissions') return 'settings_permissions';
  if (raw === 'about') return 'settings_about';
  if (raw === 'analytics') return 'reports_analytics';
  if (raw === 'activities') return 'tasks_activities';
  if (raw === 'achievements') return 'dashboard';
  if (raw === 'studio' || raw === '3d') return 'studio_3d';
  return VALID_NAV_SECTIONS.has(raw as NavSection) ? (raw as NavSection) : null;
}

function mapLandingSectionToNav(
  section: WorkspaceLandingSection | undefined
): NavSection {
  switch (section) {
    case 'projects_all':
      return 'projects_all';
    case 'ideas':
      return 'ideas';
    case 'kanban':
      return 'kanban';
    case 'dashboard':
    default:
      return 'dashboard';
  }
}

function DevTrackWorkspace() {
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [initErrorStepLabel, setInitErrorStepLabel] = useState<string | null>(
    null
  );
  const [initRetryNonce, setInitRetryNonce] = useState(0);
  const [splashDone, setSplashDone] = useState(false);
  const [splashExiting, setSplashExiting] = useState(false);
  const [startupStepId, setStartupStepId] =
    useState<StartupStepId>('app_launch');
  const [startupProgress, setStartupProgress] = useState(6);
  const [startupPhase, setStartupPhase] =
    useState<SplashStagePhase>('launching');
  const [startupStatusText, setStartupStatusText] = useState(
    'Starting D Hub Studios...'
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(false);
  const [displayName, setDisplayName] = useState<string>(() =>
    loadPersonalDisplayName()
  );
  const [workspaceSubtitle, setWorkspaceSubtitle] = useState<string>(
    DEFAULT_PERSONAL_WORKSPACE_NAME
  );

  const initialHashAppliedRef = useRef(false);
  const workspaceReadyRef = useRef(false);
  workspaceReadyRef.current = workspaceReady;
  const logoAnimatedRef = useRef(false);
  const readinessChecksRef = useRef<{
    configValid: boolean;
    servicesInitialized: boolean;
    storageReady: boolean;
    dataSources: DataLoadingSources;
  }>({
    configValid: false,
    servicesInitialized: false,
    storageReady: false,
    dataSources: createInitialDataLoadingSources(),
  });
  const finalizeTransitionRef = useRef<(() => void) | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [trashItems, setTrashItems] = useState<TrashRecord[]>([]);
  const [studioScenes, setStudioScenes] = useState<StudioSceneRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>(
    () => parseHashNav() ?? 'dashboard'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  // Modals
  const [projectModal, setProjectModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'convert';
    project?: Project;
    sourceIdea?: Idea;
    defaultStatus?: ProjectStatus;
  }>({ open: false, mode: 'create' });

  const [ideaModal, setIdeaModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    idea?: Idea;
  }>({ open: false, mode: 'create' });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressItem[]>([]);
  const uploadFilesRef = useRef<
    Map<string, { file: File; parentType: 'project' | 'idea'; parentId: string }>
  >(new Map());
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);

  const triggerMilestoneConfetti = useCallback(() => {
    setConfettiBurstKey((k) => k + 1);
    playFeedbackSound('milestone_complete');
  }, []);

  const handleUploadProgressUpdate = useCallback((item: UploadProgressItem) => {
    if (item.status === 'done') {
      uploadFilesRef.current.delete(item.fileKey);
    }
    setUploadProgress((prev) => {
      const idx = prev.findIndex((p) => p.fileKey === item.fileKey);
      if (idx === -1) return [...prev, item];
      const next = [...prev];
      next[idx] = item;
      return next;
    });
  }, []);

  const clearCompletedUploads = useCallback(() => {
    setUploadProgress((prev) => prev.filter((p) => p.status !== 'done'));
  }, []);

  const handlePauseUpload = useCallback((fileKey: string) => {
    pauseUpload(fileKey);
  }, []);

  const handleResumeUpload = useCallback((fileKey: string) => {
    resumeUpload(fileKey);
  }, []);

  const handleCancelUpload = useCallback((fileKey: string) => {
    cancelUpload(fileKey);
  }, []);

  const handleDismissUpload = useCallback((fileKey: string) => {
    uploadFilesRef.current.delete(fileKey);
    setUploadProgress((prev) => prev.filter((p) => p.fileKey !== fileKey));
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const isWorkspaceActive = Boolean(splashDone && workspaceReady);

  const handleLogoAnimationComplete = useCallback(() => {
    logoAnimatedRef.current = true;
    finalizeTransitionRef.current?.();
  }, []);

  const handleRetryStartup = useCallback(() => {
    setInitError(null);
    setInitErrorStepLabel(null);
    setDataError(null);
    setWorkspaceReady(false);
    workspaceReadyRef.current = false;
    setSplashExiting(false);
    setSplashDone(false);
    setDataLoading(true);
    setStartupStepId('initialization');
    setStartupProgress(
      computeRealStartupProgress(
        'initialization',
        createInitialDataLoadingSources()
      )
    );
    setStartupPhase('initializing');
    setStartupStatusText(getStartupStep('initialization').message);
    setInitRetryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Sync URL hash routes only after passing Welcome -> Login -> Verified Workspace
  useEffect(() => {
    if (!isWorkspaceActive) return;
    const targetHash = activeNav === 'dashboard' ? '' : `#${activeNav}`;
    if (window.location.hash !== targetHash) {
      const nextUrl = targetHash
        ? `${window.location.pathname}${window.location.search}${targetHash}`
        : `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [activeNav, isWorkspaceActive]);

  useEffect(() => {
    if (!isWorkspaceActive) return;
    const onHashChange = () => {
      const nextNav = parseHashNav();
      if (nextNav) {
        setActiveNav(nextNav);
        setSelectedProjectId(null);
        setSelectedIdeaId(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [isWorkspaceActive]);

  // Global Cmd/Ctrl + K shortcut for Global Search
  useEffect(() => {
    if (!isWorkspaceActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWorkspaceActive]);

  // Real 8-step application startup orchestration (no fixed loading timers)
  useEffect(() => {
    let active = true;
    let isRetry = initRetryNonce > 0;
    let exitTimerId = 0;
    let loadTimeoutId = 0;
    let transitionStarted = false;
    const unsubs: Array<() => void> = [];

    const clearTimers = () => {
      window.clearTimeout(exitTimerId);
      window.clearTimeout(loadTimeoutId);
    };

    const failStep = (stepId: StartupStepId, message: string) => {
      if (!active || transitionStarted) return;
      clearTimers();
      const step = getStartupStep(stepId);
      setStartupStepId(stepId);
      setStartupPhase('error');
      setStartupStatusText(`${step.label} failed`);
      setInitErrorStepLabel(step.label);
      setInitError(message);
      setDataLoading(false);
    };

    const tryCompleteReadinessAndTransition = () => {
      if (!active || transitionStarted || workspaceReadyRef.current) return;

      const checks = readinessChecksRef.current;
      const { allLoaded } = countResolvedDataSources(checks.dataSources);
      if (
        !checks.configValid ||
        !checks.servicesInitialized ||
        !checks.storageReady ||
        !allLoaded
      ) {
        return;
      }

      // Step 7: Readiness Check
      setStartupStepId('readiness_check');
      setStartupPhase('verifying');
      setStartupProgress(
        computeRealStartupProgress('readiness_check', checks.dataSources)
      );
      setStartupStatusText(getStartupStep('readiness_check').message);

      if (!logoAnimatedRef.current) {
        // Wait only for the entrance logo animation frame to finish settling
        return;
      }

      const result = runReadinessCheck({
        configValid: checks.configValid,
        servicesInitialized: checks.servicesInitialized,
        storageReady: checks.storageReady,
        dataSources: checks.dataSources,
        logoAnimated: logoAnimatedRef.current,
      });

      if (!result.ready) {
        failStep(
          'readiness_check',
          `Readiness check incomplete: ${result.failedChecks.join(', ')}.`
        );
        return;
      }

      // Step 8: Dashboard Transition
      transitionStarted = true;
      clearTimers();
      setDataLoading(false);
      setStartupStepId('dashboard_transition');
      setStartupPhase('transitioning');
      setStartupProgress(100);
      setStartupStatusText(getStartupStep('dashboard_transition').message);
      setWorkspaceReady(true);
      workspaceReadyRef.current = true;
      setSplashExiting(true);

      exitTimerId = window.setTimeout(() => {
        if (!active) return;
        setStartupPhase('ready');
        setSplashDone(true);
      }, SPLASH_EXIT_DURATION_MS);
    };

    finalizeTransitionRef.current = tryCompleteReadinessAndTransition;

    const runStartup = async () => {
      // Reset per-attempt readiness state
      readinessChecksRef.current = {
        configValid: false,
        servicesInitialized: false,
        storageReady: false,
        dataSources: createInitialDataLoadingSources(),
      };
      setDataLoading(true);
      setDataError(null);
      setInitError(null);
      setInitErrorStepLabel(null);

      // Step 1: App Launch
      const env = detectLaunchEnvironment();
      setIsStandalonePwa(env.isStandalonePwa);
      setIsOnline(env.isOnline);
      if (env.prefersReducedMotion) {
        logoAnimatedRef.current = true;
      }

      if (!isRetry) {
        setStartupStepId('app_launch');
        setStartupPhase('launching');
        setStartupProgress(
          computeRealStartupProgress(
            'app_launch',
            readinessChecksRef.current.dataSources
          )
        );
        setStartupStatusText(getStartupStep('app_launch').message);

        // Step 2: Splash Screen
        setStartupStepId('splash_screen');
        setStartupProgress(
          computeRealStartupProgress(
            'splash_screen',
            readinessChecksRef.current.dataSources
          )
        );

        // Step 3: Logo Animation (runs in parallel with initialization below)
        setStartupStepId('logo_animation');
        setStartupProgress(
          computeRealStartupProgress(
            'logo_animation',
            readinessChecksRef.current.dataSources
          )
        );
      }

      // Step 4: Initialization (config + essential client services)
      setStartupStepId('initialization');
      setStartupPhase('initializing');
      setStartupProgress(
        computeRealStartupProgress(
          'initialization',
          readinessChecksRef.current.dataSources
        )
      );
      setStartupStatusText(getStartupStep('initialization').message);

      const configCheck = validateFirebaseConfig();
      if (!configCheck.ok) {
        failStep(
          'initialization',
          `Missing required configuration: ${configCheck.missingFields.join(', ')}.`
        );
        return;
      }
      readinessChecksRef.current.configValid = true;

      try {
        loadAudioFeedbackSettings();
        setDisplayName(loadPersonalDisplayName());
        readinessChecksRef.current.servicesInitialized = true;
      } catch (err) {
        failStep(
          'initialization',
          getFriendlyErrorMessage(err) || 'Failed to load essential services.'
        );
        return;
      }

      if (!active) return;

      // Step 5: Storage Initialization (Firebase + local storage)
      setStartupStepId('storage_initialization');
      setStartupPhase('storage');
      setStartupProgress(
        computeRealStartupProgress(
          'storage_initialization',
          readinessChecksRef.current.dataSources
        )
      );
      setStartupStatusText(getStartupStep('storage_initialization').message);

      probeLocalStorage();
      const storageCheck = verifyStorageServices();
      if (!storageCheck.ok) {
        failStep(
          'storage_initialization',
          storageCheck.error || 'Firebase storage services failed to initialize.'
        );
        return;
      }

      const connection = await testConnection({ force: isRetry });
      if (!active) return;
      if (!connection.ok && connection.offline && !env.isOnline) {
        failStep(
          'storage_initialization',
          'No internet connection detected. Connect to the internet to load your workspace.'
        );
        return;
      }

      readinessChecksRef.current.storageReady = true;

      // Step 6: Data Loading (real parallel Firestore subscriptions + metadata)
      setStartupStepId('data_loading');
      setStartupPhase('loading_data');
      setStartupProgress(
        computeRealStartupProgress(
          'data_loading',
          readinessChecksRef.current.dataSources
        )
      );
      setStartupStatusText(
        buildDataLoadingMessage(readinessChecksRef.current.dataSources)
      );

      loadTimeoutId = window.setTimeout(() => {
        if (!active || transitionStarted || workspaceReadyRef.current) return;
        failStep(
          'data_loading',
          'Loading your workspace data timed out. Please check your connection and try again.'
        );
      }, DATA_LOAD_TIMEOUT_MS);

      const markSourceLoaded = (key: keyof DataLoadingSources) => {
        if (!active) return;
        const sources = readinessChecksRef.current.dataSources;
        if (sources[key]) return;
        sources[key] = true;

        if (!workspaceReadyRef.current && !transitionStarted) {
          setStartupProgress(computeRealStartupProgress('data_loading', sources));
          setStartupStatusText(buildDataLoadingMessage(sources));
          tryCompleteReadinessAndTransition();
        }
      };

      const onSubError = (sourceLabel: string, err: Error) => {
        if (!active) return;
        const friendly = getFriendlyErrorMessage(err);
        if (!workspaceReadyRef.current && !transitionStarted) {
          failStep(
            'data_loading',
            `Could not load ${sourceLabel}: ${friendly}`
          );
        } else {
          setDataError(friendly);
          setDataLoading(false);
        }
      };

      // Workspace metadata (non-fatal if document doesn't exist yet)
      void loadPrimaryWorkspaceSettings()
        .then((ws) => {
          if (!active || !ws) return;
          if (ws.workspaceName) {
            setWorkspaceSubtitle(ws.workspaceName);
          }
          if (!initialHashAppliedRef.current && !parseHashNav()) {
            initialHashAppliedRef.current = true;
            setActiveNav(mapLandingSectionToNav(ws.defaultLandingSection));
          }
        })
        .catch(() => {
          // Use default personal workspace metadata when unavailable
        })
        .finally(() => {
          markSourceLoaded('workspaceSettings');
        });

      unsubs.push(
        subscribeProjects(
          PERSONAL_OWNER_ID,
          (list) => {
            setProjects(list);
            markSourceLoaded('projects');
          },
          (err) => onSubError('saved projects', err)
        ),
        subscribeIdeas(
          PERSONAL_OWNER_ID,
          (list) => {
            setIdeas(list);
            markSourceLoaded('ideas');
          },
          (err) => onSubError('saved ideas', err)
        ),
        subscribeAttachments(
          PERSONAL_OWNER_ID,
          (list) => {
            setAttachments(list);
            markSourceLoaded('attachments');
          },
          (err) => onSubError('file metadata', err)
        ),
        subscribeActivities(
          PERSONAL_OWNER_ID,
          (list) => {
            setActivities(list);
            markSourceLoaded('activities');
          },
          (err) => onSubError('activity history', err)
        ),
        subscribeTrash(
          PERSONAL_OWNER_ID,
          (list) => {
            setTrashItems(list);
            markSourceLoaded('trash');
          },
          (err) => onSubError('trash archive', err)
        ),
        subscribeStudioScenes(
          (list) => {
            setStudioScenes(list);
            markSourceLoaded('studioScenes');
          },
          (err) => {
            console.error('Studio scenes subscription error:', err);
            markSourceLoaded('studioScenes');
          }
        )
      );
    };

    void runStartup();

    return () => {
      active = false;
      finalizeTransitionRef.current = null;
      clearTimers();
      for (const unsub of unsubs) {
        try {
          unsub();
        } catch {
          // Ignore unsubscribe cleanup errors
        }
      }
    };
  }, [initRetryNonce]);

  const projectTechSuggestions = useMemo(() => {
    const excludedId =
      projectModal.mode === 'edit' && projectModal.project
        ? projectModal.project.id
        : null;
    const stats = new Map<
      string,
      { count: number; variants: Map<string, number> }
    >();
    for (const p of projects) {
      if (excludedId && p.id === excludedId) continue;
      const seenInProject = new Set<string>();
      for (const item of p.technologies) {
        const clean = item.trim();
        if (!clean) continue;
        const lower = clean.toLowerCase();
        if (seenInProject.has(lower)) continue;
        seenInProject.add(lower);
        let entry = stats.get(lower);
        if (!entry) {
          entry = { count: 0, variants: new Map() };
          stats.set(lower, entry);
        }
        entry.count += 1;
        entry.variants.set(clean, (entry.variants.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(stats.values())
      .map((entry) => {
        let bestLabel = '';
        let bestVariantCount = -1;
        for (const [label, vCount] of entry.variants.entries()) {
          if (vCount > bestVariantCount) {
            bestVariantCount = vCount;
            bestLabel = label;
          }
        }
        return { value: bestLabel, count: entry.count };
      })
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.value.localeCompare(b.value);
      });
  }, [projects, projectModal.mode, projectModal.project]);

  const techSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      for (const item of p.technologies) {
        const clean = item.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    for (const idea of ideas) {
      for (const item of idea.technologiesRequired) {
        const clean = item.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [projects, ideas]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const selectedIdea = useMemo(
    () => ideas.find((i) => i.id === selectedIdeaId) ?? null,
    [ideas, selectedIdeaId]
  );

  const navGroups: { title: string; items: NavGroupItem[] }[] = useMemo(
    () => [
      {
        title: 'Overview',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'project_overview', label: 'Project Overview', icon: Layers },
          { id: 'project_updates', label: 'Project Updates', icon: History },
        ],
      },
      {
        title: 'Projects & Tracking',
        items: [
          {
            id: 'projects_in_progress',
            label: 'Active Projects',
            count: projects.filter((p) => p.status === 'in_progress').length,
            icon: Clock,
          },
          {
            id: 'projects_completed',
            label: 'Completed Projects',
            count: projects.filter((p) => p.status === 'completed').length,
            icon: CheckCircle2,
          },
          {
            id: 'projects_dropped',
            label: 'Dropped Projects',
            count: projects.filter((p) => p.status === 'dropped').length,
            icon: XCircle,
          },
          {
            id: 'projects_upcoming',
            label: 'Pending Projects',
            count: projects.filter((p) => p.status === 'upcoming').length,
            icon: CalendarClock,
          },
          { id: 'projects_timeline', label: 'Project Timeline', icon: CalendarRange },
          {
            id: 'tasks_activities',
            label: 'Tasks & Activities',
            count: activities.length,
            icon: Activity,
          },
          { id: 'reports_analytics', label: 'Reports & Analytics', icon: BarChart3 },
          {
            id: 'projects_all',
            label: 'All Projects',
            count: projects.length,
            icon: FolderKanban,
          },
          { id: 'kanban', label: 'Workflow Board', icon: Kanban },
          { id: 'ideas', label: 'Project Ideas', count: ideas.length, icon: Lightbulb },
          { id: 'calendar', label: 'Project Calendar', icon: CalendarDays },
          {
            id: 'projects_archived',
            label: 'Archived',
            count: projects.filter((p) => p.status === 'archived').length,
            icon: Archive,
          },
        ],
      },
      {
        title: 'Creative Studio',
        items: [
          {
            id: 'studio_3d',
            label: '3D Design Studio',
            count: studioScenes.length > 0 ? studioScenes.length : undefined,
            icon: Box,
          },
        ],
      },
      {
        title: 'Settings & Workspace',
        items: [
          {
            id: 'settings_profile',
            label: 'Profile & Settings',
            icon: Settings,
          },
          { id: 'settings_permissions', label: 'Permissions', icon: Shield },
          { id: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
          {
            id: 'trash',
            label: 'Trash',
            count: trashItems.length,
            icon: Trash2,
          },
          { id: 'settings_about', label: 'About', icon: Info },
        ],
      },
    ],
    [
      projects,
      ideas,
      activities.length,
      trashItems,
      studioScenes.length,
    ]
  );

  const carriedIdeaAttachments = useMemo(() => {
    if (projectModal.mode !== 'convert' || !projectModal.sourceIdea) return [];
    return attachments.filter(
      (a) =>
        a.parentType === 'idea' && a.parentId === projectModal.sourceIdea!.id
    );
  }, [projectModal, attachments]);

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setSelectedProjectId(null);
    setSelectedIdeaId(null);
    setMoreMenuOpen(false);
  };

  const openProjectDetail = (projectId: string) => {
    setSelectedProjectId(projectId);
    setSelectedIdeaId(null);
    setMoreMenuOpen(false);
  };

  const openIdeaDetail = (ideaId: string) => {
    setSelectedIdeaId(ideaId);
    setSelectedProjectId(null);
    setMoreMenuOpen(false);
  };

  // Handlers for Project CRUD
  const handleProjectSubmit = async (
    input: ProjectFormInput,
    newFiles: File[],
    selectedCarriedAttachments: Attachment[]
  ) => {
    clearCompletedUploads();
    const nextProgress =
      input.status === 'completed' ? 100 : clampProgress(input.progressPercentage);
    const prevProgress =
      projectModal.mode === 'edit' && projectModal.project
        ? getDisplayProgress(projectModal.project)
        : 0;
    const reached100Now = nextProgress >= 100 && prevProgress < 100;
    let uploadFailuresCount = 0;

    const handleProjectUploadFailures = (
      failed: Array<{ file: File; error: string }>,
      parentId: string
    ) => {
      uploadFailuresCount = failed.length;
      for (const entry of failed) {
        uploadFilesRef.current.set(buildFileKey(entry.file), {
          file: entry.file,
          parentType: 'project',
          parentId,
        });
      }
      pushToast(
        'error',
        failed.length === 1
          ? `Project saved, but "${failed[0].file.name}" failed to upload: ${failed[0].error}`
          : `Project saved, but ${failed.length} attachments failed to upload. Use Retry to resume.`
      );
    };

    try {
      if (projectModal.mode === 'edit' && projectModal.project) {
        await updateProject(
          PERSONAL_OWNER_ID,
          projectModal.project.id,
          input,
          newFiles,
          attachments,
          handleUploadProgressUpdate,
          projectModal.project,
          handleProjectUploadFailures
        );
        if (uploadFailuresCount === 0) {
          if (reached100Now) {
            triggerMilestoneConfetti();
            pushToast('success', `Milestone reached 100% on "${input.title}"!`);
          } else {
            playFeedbackSound('project_updated');
            pushToast('success', 'Project updated successfully.');
          }
        }
        setProjectModal({ open: false, mode: 'create' });
      } else if (projectModal.mode === 'convert' && projectModal.sourceIdea) {
        const newId = await createProject(
          PERSONAL_OWNER_ID,
          input,
          newFiles,
          selectedCarriedAttachments,
          projectModal.sourceIdea.id,
          handleUploadProgressUpdate,
          projectModal.sourceIdea.title,
          handleProjectUploadFailures
        );
        if (uploadFailuresCount === 0) {
          if (reached100Now) {
            triggerMilestoneConfetti();
            pushToast('success', `Idea converted & reached 100% on "${input.title}"!`);
          } else {
            playFeedbackSound('project_created');
            pushToast('success', 'Idea converted to project successfully.');
          }
        }
        setProjectModal({ open: false, mode: 'create' });
        setActiveNav('projects_all');
        setSelectedIdeaId(null);
        setSelectedProjectId(newId);
      } else {
        const newId = await createProject(
          PERSONAL_OWNER_ID,
          input,
          newFiles,
          [],
          undefined,
          handleUploadProgressUpdate,
          undefined,
          handleProjectUploadFailures
        );
        if (uploadFailuresCount === 0) {
          if (reached100Now) {
            triggerMilestoneConfetti();
            pushToast('success', `Project "${input.title}" created at 100% completion!`);
          } else {
            playFeedbackSound('project_created');
            pushToast('success', 'Project created successfully.');
          }
        }
        setProjectModal({ open: false, mode: 'create' });
        setActiveNav('projects_all');
        setSelectedProjectId(newId);
      }
      if (uploadFailuresCount === 0) {
        clearCompletedUploads();
      }
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleQuickProjectStatusChange = async (
    projectId: string,
    status: ProjectStatus
  ) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const prevProgress = getDisplayProgress(target);
    const nextProgress =
      status === 'completed' ? 100 : clampProgress(target.progressPercentage);
    const reached100Now = nextProgress >= 100 && prevProgress < 100;

    try {
      await updateProjectStatus(PERSONAL_OWNER_ID, target, status);
      if (reached100Now) {
        triggerMilestoneConfetti();
        pushToast('success', `"${target.title}" reached 100% completion!`);
      } else {
        playFeedbackSound('status_changed');
        pushToast('success', 'Project status updated.');
      }
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleProjectProgressUpdate = async (
    projectId: string,
    progress: {
      progressPercentage: number;
      currentMilestone: string;
      progressDescription: string;
    }
  ) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const prevProgress = getDisplayProgress(target);
    const nextProgress =
      target.status === 'completed'
        ? 100
        : clampProgress(progress.progressPercentage);
    const reached100Now = nextProgress >= 100 && prevProgress < 100;

    try {
      await updateProjectProgress(PERSONAL_OWNER_ID, target, progress);
      if (reached100Now) {
        triggerMilestoneConfetti();
        const label = progress.currentMilestone.trim()
          ? ` (${progress.currentMilestone.trim()})`
          : '';
        pushToast('success', `Milestone reached 100% on "${target.title}"${label}!`);
      } else {
        playFeedbackSound('project_updated');
        pushToast('success', 'Project progress updated.');
      }
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  // Soft-delete Project -> moves to Trash without deleting attachments
  const handleDeleteProject = async (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    try {
      await moveProjectToTrash(PERSONAL_OWNER_ID, target);
      setSelectedProjectId(null);
      playFeedbackSound('trash_moved');
      pushToast('success', `"${target.title}" moved to Trash.`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Handlers for Idea CRUD
  const handleIdeaSubmit = async (input: IdeaFormInput, newFiles: File[]) => {
    clearCompletedUploads();
    let uploadFailuresCount = 0;

    const handleIdeaUploadFailures = (
      failed: Array<{ file: File; error: string }>,
      parentId: string
    ) => {
      uploadFailuresCount = failed.length;
      for (const entry of failed) {
        uploadFilesRef.current.set(buildFileKey(entry.file), {
          file: entry.file,
          parentType: 'idea',
          parentId,
        });
      }
      pushToast(
        'error',
        failed.length === 1
          ? `Idea saved, but "${failed[0].file.name}" failed to upload: ${failed[0].error}`
          : `Idea saved, but ${failed.length} attachments failed to upload. Use Retry to resume.`
      );
    };

    try {
      if (ideaModal.mode === 'edit' && ideaModal.idea) {
        await updateIdea(
          PERSONAL_OWNER_ID,
          ideaModal.idea.id,
          input,
          newFiles,
          attachments,
          handleUploadProgressUpdate,
          handleIdeaUploadFailures
        );
        if (uploadFailuresCount === 0) {
          playFeedbackSound('project_updated');
          pushToast('success', 'Idea updated successfully.');
        }
        setIdeaModal({ open: false, mode: 'create' });
      } else {
        const newId = await createIdea(
          PERSONAL_OWNER_ID,
          input,
          newFiles,
          handleUploadProgressUpdate,
          handleIdeaUploadFailures
        );
        if (uploadFailuresCount === 0) {
          playFeedbackSound('idea_created');
          pushToast('success', 'Project idea saved.');
        }
        setIdeaModal({ open: false, mode: 'create' });
        setActiveNav('ideas');
        setSelectedIdeaId(newId);
      }
      if (uploadFailuresCount === 0) {
        clearCompletedUploads();
      }
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  // Soft-delete Idea -> moves to Trash
  const handleDeleteIdea = async (ideaId: string) => {
    const target = ideas.find((i) => i.id === ideaId);
    if (!target) return;
    try {
      await moveIdeaToTrash(PERSONAL_OWNER_ID, target);
      setSelectedIdeaId(null);
      playFeedbackSound('trash_moved');
      pushToast('success', `"${target.title}" moved to Trash.`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Handlers for Trash
  const handleRestoreTrashItem = async (item: TrashRecord) => {
    try {
      await restoreFromTrash(PERSONAL_OWNER_ID, item, {
        projectIds: new Set(projects.map((p) => p.id)),
        ideaIds: new Set(ideas.map((i) => i.id)),
        noteIds: new Set<string>(),
        bookmarkIds: new Set<string>(),
      });
      playFeedbackSound('restored');
      pushToast('success', `Restored "${item.recordName}".`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handlePermanentDeleteTrashItem = async (item: TrashRecord) => {
    try {
      await permanentlyDeleteTrashItem(PERSONAL_OWNER_ID, item, attachments);
      pushToast('success', `Permanently deleted "${item.recordName}".`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleClearAllTrash = async () => {
    try {
      await clearAllTrash(PERSONAL_OWNER_ID, trashItems, attachments);
      pushToast('success', 'Trash cleared permanently.');
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Direct Attachment Upload, Retry & Delete inside Detail Views
  const handleUploadAttachmentsToParent = async (
    parentType: 'project' | 'idea',
    parentId: string,
    files: File[]
  ) => {
    const validFiles: File[] = [];
    for (const file of files) {
      const err = validateFileForUpload(file);
      if (err) {
        handleUploadProgressUpdate({
          fileKey: buildFileKey(file),
          fileName: file.name,
          percent: 0,
          bytesTransferred: 0,
          totalBytes: file.size,
          extension: getFileExtension(file.name),
          status: 'error',
          error: err,
        });
        pushToast('error', err);
      } else {
        validFiles.push(file);
      }
    }
    if (validFiles.length === 0) return;

    const parentAttachments = attachments.filter(
      (a) => a.parentType === parentType && a.parentId === parentId
    );
    clearCompletedUploads();

    for (const file of validFiles) {
      uploadFilesRef.current.set(buildFileKey(file), {
        file,
        parentType,
        parentId,
      });
    }

    const { succeeded, failed } = await uploadAttachmentsWithConcurrency(
      PERSONAL_OWNER_ID,
      parentType,
      parentId,
      validFiles,
      parentAttachments,
      handleUploadProgressUpdate
    );

    if (succeeded.length > 0) {
      pushToast(
        'success',
        succeeded.length === 1 && validFiles.length === 1
          ? `"${validFiles[0].name}" uploaded.`
          : `${succeeded.length} of ${validFiles.length} files uploaded.`
      );
      setTimeout(() => {
        setUploadProgress((prev) => prev.filter((p) => p.status !== 'done'));
      }, 2000);
    }

    if (failed.length > 0) {
      pushToast(
        'error',
        failed.length === 1
          ? failed[0].error
          : `${failed.length} uploads failed or were canceled. Click Retry on any failed file.`
      );
    }
  };

  const handleRetryUpload = async (fileKey: string) => {
    const cached = uploadFilesRef.current.get(fileKey);
    if (!cached) {
      pushToast('error', 'Please re-select this file to retry uploading.');
      return;
    }
    const parentAttachments = attachments.filter(
      (a) => a.parentType === cached.parentType && a.parentId === cached.parentId
    );
    try {
      await uploadAttachment(
        PERSONAL_OWNER_ID,
        cached.parentType,
        cached.parentId,
        cached.file,
        parentAttachments,
        handleUploadProgressUpdate
      );
      pushToast('success', `"${cached.file.name}" uploaded.`);
      setTimeout(() => {
        setUploadProgress((prev) => prev.filter((p) => p.fileKey !== fileKey || p.status !== 'done'));
      }, 2000);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleDeleteSingleAttachment = async (attachment: Attachment) => {
    try {
      await deleteAttachmentRecord(PERSONAL_OWNER_ID, attachment, attachments);
      pushToast('success', `"${attachment.fileName}" removed.`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const splashOverlay = (
    <AnimatePresence>
      {!splashDone && (
        <SplashScreen
          key="dhub-startup-splash"
          progress={startupProgress}
          currentStepId={startupStepId}
          statusText={startupStatusText}
          stagePhase={startupPhase}
          isOnline={isOnline}
          isStandalonePwa={isStandalonePwa}
          errorStepLabel={initErrorStepLabel}
          errorMessage={initError}
          onRetry={handleRetryStartup}
          onLogoAnimationComplete={handleLogoAnimationComplete}
          exiting={splashExiting}
        />
      )}
    </AnimatePresence>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Brand + Collapse Toggle */}
      <div
        className={`h-14 border-b border-slate-200 dark:border-slate-800 flex items-center shrink-0 ${
          sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-left cursor-pointer min-w-0"
          >
            <DHubLogo size="sm" showWordmark subtitle={workspaceSubtitle} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation Links */}
      <nav
        aria-label="Primary sidebar navigation"
        className="flex-1 overflow-y-auto p-3 space-y-5"
      >
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  !selectedProject && !selectedIdea && activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={
                      typeof item.count === 'number'
                        ? `${item.label} (${item.count})`
                        : item.label
                    }
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                      sidebarCollapsed ? 'justify-center' : 'justify-between'
                    } ${
                      isActive
                        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      />
                      {!sidebarCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </span>
                    {!sidebarCollapsed && typeof item.count === 'number' && (
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

      </nav>

      {/* Personal Workspace Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        {!sidebarCollapsed ? (
          <button
            type="button"
            onClick={() => handleNavigate('settings_profile')}
            title="Open Profile & Settings"
            className="flex-1 min-w-0 text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {displayName || DEFAULT_PERSONAL_WORKSPACE_NAME}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Personal Workspace
            </p>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleNavigate('settings_profile')}
            title="Open Profile & Settings"
            aria-label="Open Profile & Settings"
            className="p-2 text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer mx-auto"
          >
            <Settings className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  const renderMainContent = () => {
    if (selectedProject) {
      const sourceIdea = selectedProject.sourceIdeaId
        ? ideas.find((i) => i.id === selectedProject.sourceIdeaId)
        : undefined;
      const projectAttachments = attachments.filter(
        (a) => a.parentType === 'project' && a.parentId === selectedProject.id
      );
      return (
        <ProjectDetailView
          ownerId={PERSONAL_OWNER_ID}
          project={selectedProject}
          sourceIdea={sourceIdea}
          attachments={projectAttachments}
          uploadProgress={uploadProgress}
          onBack={() => setSelectedProjectId(null)}
          onEdit={() =>
            setProjectModal({
              open: true,
              mode: 'edit',
              project: selectedProject,
            })
          }
          onDelete={() => handleDeleteProject(selectedProject.id)}
          onStatusChange={(status) =>
            handleQuickProjectStatusChange(selectedProject.id, status)
          }
          onProgressUpdate={(progress) =>
            handleProjectProgressUpdate(selectedProject.id, progress)
          }
          onUploadFiles={(files) =>
            handleUploadAttachmentsToParent('project', selectedProject.id, files)
          }
          onDeleteAttachment={handleDeleteSingleAttachment}
          onPauseUpload={handlePauseUpload}
          onResumeUpload={handleResumeUpload}
          onCancelUpload={handleCancelUpload}
          onRetryUpload={(key) => void handleRetryUpload(key)}
          onDismissUpload={handleDismissUpload}
          onOpenIdea={openIdeaDetail}
          onCelebrateMilestone={triggerMilestoneConfetti}
          onError={(msg) => pushToast('error', msg)}
        />
      );
    }

    if (selectedIdea) {
      const linkedProject = selectedIdea.convertedProjectId
        ? projects.find((p) => p.id === selectedIdea.convertedProjectId)
        : undefined;
      const ideaAttachments = attachments.filter(
        (a) => a.parentType === 'idea' && a.parentId === selectedIdea.id
      );
      return (
        <IdeaDetailView
          ownerId={PERSONAL_OWNER_ID}
          idea={selectedIdea}
          linkedProject={linkedProject}
          attachments={ideaAttachments}
          uploadProgress={uploadProgress}
          onBack={() => setSelectedIdeaId(null)}
          onEdit={() =>
            setIdeaModal({ open: true, mode: 'edit', idea: selectedIdea })
          }
          onDelete={() => handleDeleteIdea(selectedIdea.id)}
          onConvertToProject={() =>
            setProjectModal({
              open: true,
              mode: 'convert',
              sourceIdea: selectedIdea,
            })
          }
          onOpenProject={openProjectDetail}
          onUploadFiles={(files) =>
            handleUploadAttachmentsToParent('idea', selectedIdea.id, files)
          }
          onDeleteAttachment={handleDeleteSingleAttachment}
          onPauseUpload={handlePauseUpload}
          onResumeUpload={handleResumeUpload}
          onCancelUpload={handleCancelUpload}
          onRetryUpload={(key) => void handleRetryUpload(key)}
          onDismissUpload={handleDismissUpload}
          onError={(msg) => pushToast('error', msg)}
        />
      );
    }

    switch (activeNav) {
      case 'dashboard':
        return (
          <DashboardView
            projects={projects}
            activities={activities}
            loading={dataLoading}
            onNavigate={handleNavigate}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
            onAddIdea={() => setIdeaModal({ open: true, mode: 'create' })}
          />
        );
      case 'project_overview':
        return (
          <ProjectOverviewView
            projects={projects}
            ideas={ideas}
            attachments={attachments}
            loading={dataLoading}
            onNavigate={handleNavigate}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
          />
        );
      case 'project_updates':
        return (
          <ProjectUpdatesView
            projects={projects}
            activities={activities}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
          />
        );
      case 'tasks_activities':
        return (
          <TasksActivitiesView
            projects={projects}
            ideas={ideas}
            activities={activities}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onSelectIdea={openIdeaDetail}
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'reports_analytics':
        return (
          <ReportsAnalyticsView
            projects={projects}
            ideas={ideas}
            activities={activities}
            attachments={attachments}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
          />
        );
      case 'ideas':
        return (
          <IdeasListView
            ideas={ideas}
            attachments={attachments}
            loading={dataLoading}
            onSelectIdea={openIdeaDetail}
            onAddIdea={() => setIdeaModal({ open: true, mode: 'create' })}
          />
        );
      case 'projects_all':
        return (
          <ProjectsListView
            title="All Projects"
            subtitle="Complete directory of your tracked software projects."
            projects={projects}
            attachments={attachments}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={(defaultStatus) =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: defaultStatus ?? 'in_progress',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
            onViewTimeline={() => handleNavigate('projects_timeline')}
          />
        );
      case 'kanban':
        return (
          <KanbanBoardView
            projects={projects}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onQuickStatusChange={handleQuickProjectStatusChange}
            onAddProject={(defaultStatus) =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: defaultStatus ?? 'in_progress',
              })
            }
            onOpenArchived={() => handleNavigate('projects_archived')}
          />
        );
      case 'projects_timeline':
        return (
          <ProjectsTimelineView
            projects={projects}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
          />
        );
      case 'projects_completed':
        return (
          <ProjectsListView
            title="Completed Projects"
            subtitle="Finished and shipped software builds."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="completed"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'completed',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_in_progress':
        return (
          <ProjectsListView
            title="Active Projects"
            subtitle="Projects currently in active development."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="in_progress"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_upcoming':
        return (
          <ProjectsListView
            title="Pending Projects"
            subtitle="Planned and upcoming projects queued for development."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="upcoming"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'upcoming',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_archived':
        return (
          <ProjectsListView
            title="Archived Projects"
            subtitle="Long-term inactive projects preserved for future reference."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="archived"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'archived',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_dropped':
        return (
          <ProjectsListView
            title="Dropped Projects"
            subtitle="Archived, paused, or discontinued software experiments."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="dropped"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'dropped',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'calendar':
        return (
          <ProjectCalendarView
            projects={projects}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
          />
        );
      case 'backup':
        return (
          <BackupRestoreView
            ownerId={PERSONAL_OWNER_ID}
            projects={projects}
            ideas={ideas}
            activities={activities}
            attachments={attachments}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        );
      case 'trash':
        return (
          <TrashView
            trashItems={trashItems}
            attachments={attachments}
            loading={dataLoading}
            onRestoreItem={handleRestoreTrashItem}
            onPermanentDeleteItem={handlePermanentDeleteTrashItem}
            onClearAllTrash={handleClearAllTrash}
          />
        );
      case 'settings_profile':
      case 'settings_security':
      case 'settings_sessions':
      case 'settings_permissions':
      case 'settings_about':
        return (
          <SettingsProfileView
            activeTab={
              activeNav === 'settings_permissions'
                ? 'permissions'
                : activeNav === 'settings_about'
                  ? 'about'
                  : 'profile'
            }
            onSelectTab={(nextTab) => handleNavigate(nextTab)}
            onDisplayNameChanged={(name) => setDisplayName(name)}
            onWorkspaceNameChanged={(name) => setWorkspaceSubtitle(name)}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        );
      case 'studio_3d':
        return (
          <StudioView
            projects={projects}
            attachments={attachments}
            savedScenes={studioScenes}
            onUploadExportToProject={async (projectId, file) => {
              const parentAtts = attachments.filter(
                (a) => a.parentType === 'project' && a.parentId === projectId
              );
              await uploadAttachment(
                PERSONAL_OWNER_ID,
                'project',
                projectId,
                file,
                parentAtts,
                handleUploadProgressUpdate
              );
            }}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        );
    }
  };

  const mobilePrimaryTabs: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects_all', label: 'Projects', icon: FolderKanban },
    { id: 'ideas', label: 'Ideas', icon: Lightbulb },
    { id: 'kanban', label: 'Board', icon: Kanban },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  ];

  const isSecondaryNavActive =
    !selectedProject &&
    !selectedIdea &&
    !mobilePrimaryTabs.some((tab) => tab.id === activeNav);

  // Strictly prevent rendering the dashboard DOM before essential initialization & readiness complete
  return (
    <>
      {workspaceReady && (
        <motion.div
          initial={splashDone ? false : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
          className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex"
        >
      {/* Desktop Fixed Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Sticky Header */}
        <header className="hidden lg:flex sticky top-0 z-30 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setGlobalSearchOpen(true)}
            className="flex-1 max-w-md flex items-center justify-between gap-3 px-3.5 h-9 text-sm text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
              <span className="truncate">
                Search projects and ideas...
              </span>
            </span>
            <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            <ThemeToggle variant="header" />
            <button
              type="button"
              onClick={() => setIdeaModal({ open: true, mode: 'create' })}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Idea
            </button>
            <button
              type="button"
              onClick={() =>
                setProjectModal({
                  open: true,
                  mode: 'create',
                  defaultStatus: 'in_progress',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Project
            </button>
          </div>
        </header>

        {/* Mobile Sticky Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 min-h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex-1 min-w-0 flex items-center mr-3 min-h-[44px] py-0.5 text-left cursor-pointer"
          >
            <DHubLogo
              size="sm"
              showWordmark
              subtitle={workspaceSubtitle}
            />
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label="Open global search"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setProjectModal({
                  open: true,
                  mode: 'create',
                  defaultStatus: 'in_progress',
                })
              }
              className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 min-h-[38px] sm:min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Project
            </button>
          </div>
        </header>

        <main
          className={
            !selectedProject && !selectedIdea && activeNav === 'studio_3d'
              ? 'w-full h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-3.5rem)] min-h-[540px] min-w-0 flex flex-col overflow-hidden'
              : 'flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-6 lg:pb-10 max-w-6xl w-full mx-auto'
          }
        >
          {dataError && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{dataError}</span>
            </div>
          )}

          {renderMainContent()}
        </main>

        {!( !selectedProject && !selectedIdea && activeNav === 'studio_3d') && (
          <FooterCopyright variant="workspace" />
        )}
      </div>

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-6"
      >
        {mobilePrimaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            !selectedProject &&
            !selectedIdea &&
            !moreMenuOpen &&
            activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer transition-colors ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer transition-colors ${
            moreMenuOpen || isSecondaryNavActive
              ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation views"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white dark:bg-slate-900 rounded-t-2xl border-t border-slate-200 dark:border-slate-800 max-h-[85dvh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Workspace Menu
              </span>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                aria-label="Close workspace menu"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Mobile Quick Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setProjectModal({
                      open: true,
                      mode: 'create',
                      defaultStatus: 'in_progress',
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setIdeaModal({ open: true, mode: 'create' });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Idea
                </button>
              </div>

              {navGroups.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-1 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        !selectedProject &&
                        !selectedIdea &&
                        activeNav === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavigate(item.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 min-h-[44px] text-sm rounded-xl transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.count === 'number' && (
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Personal Workspace */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleNavigate('settings_profile')}
                  className="w-full min-w-0 text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {displayName || DEFAULT_PERSONAL_WORKSPACE_NAME}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Personal Workspace · Settings
                  </p>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Search Modal */}
      <GlobalSearchModal
        open={globalSearchOpen}
        projects={projects}
        ideas={ideas}
        onClose={() => setGlobalSearchOpen(false)}
        onOpenProject={openProjectDetail}
        onOpenIdea={openIdeaDetail}
      />

      {/* Project Create / Edit / Convert Modal */}
      <ProjectFormModal
        open={projectModal.open}
        mode={projectModal.mode}
        initialProject={projectModal.project}
        sourceIdea={projectModal.sourceIdea}
        defaultStatus={projectModal.defaultStatus}
        carriedAttachments={carriedIdeaAttachments}
        techSuggestions={projectTechSuggestions}
        uploadProgress={uploadProgress}
        onPauseUpload={handlePauseUpload}
        onResumeUpload={handleResumeUpload}
        onCancelUpload={handleCancelUpload}
        onRetryUpload={(key) => void handleRetryUpload(key)}
        onDismissUpload={handleDismissUpload}
        onClose={() => {
          clearCompletedUploads();
          setProjectModal({ open: false, mode: 'create' });
        }}
        onSubmit={handleProjectSubmit}
      />

      {/* Idea Create / Edit Modal */}
      <IdeaFormModal
        open={ideaModal.open}
        mode={ideaModal.mode}
        initialIdea={ideaModal.idea}
        techSuggestions={techSuggestions}
        uploadProgress={uploadProgress}
        onPauseUpload={handlePauseUpload}
        onResumeUpload={handleResumeUpload}
        onCancelUpload={handleCancelUpload}
        onRetryUpload={(key) => void handleRetryUpload(key)}
        onDismissUpload={handleDismissUpload}
        onClose={() => {
          clearCompletedUploads();
          setIdeaModal({ open: false, mode: 'create' });
        }}
        onSubmit={handleIdeaSubmit}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-16 lg:top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
                t.type === 'error'
                  ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200'
                  : 'bg-slate-900 dark:bg-slate-800 border-slate-800 dark:border-slate-700 text-white'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== t.id))
                }
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

        {/* Celebratory Confetti Overlay on 100% Milestone Completion */}
        <MilestoneConfettiOverlay burstKey={confettiBurstKey} />
      </motion.div>
      )}
      {splashOverlay}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <DevTrackWorkspace />
      </ErrorBoundary>
    </MotionConfig>
  );
}
