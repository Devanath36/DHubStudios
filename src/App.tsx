import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  Archive,
  BarChart3,
  BookOpen,
  Box,
  Boxes,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  DatabaseBackup,
  Download,
  Film,
  FolderKanban,
  FolderOpen,
  HardDrive,
  History,
  Info,
  Kanban,
  Layers,
  LayoutDashboard,
  Library,
  Lightbulb,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActivityRecord,
  Attachment,
  Idea,
  IdeaFormInput,
  NavSection,
  ParentType,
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
  detachAttachmentReference,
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
  formatBytes,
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
  CINEMATIC_INIT_MESSAGES,
  CinematicStage,
  DATA_LOAD_TIMEOUT_MS,
  DataLoadingSources,
  STAGE1_LAUNCH_MS,
  STAGE2_ZOOM_IN_MS,
  STAGE3_STEP_MS,
  STAGE4_TRANSITION_MS,
  STAGE5_REVEAL_MS,
  StartupStepId,
  buildPendingDataNote,
  computeCinematicProgress,
  countResolvedDataSources,
  createInitialDataLoadingSources,
  detectLaunchEnvironment,
  getStartupStep,
  isInitStepGateSatisfied,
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
import { ResourcesHubView } from './components/ResourcesHubView';
import { StorageManagementView } from './components/StorageManagementView';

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
  'resources_docs',
  'resources_library',
  'resources_references',
  'resources_files',
  'resources_downloads',
  'studio_3d',
  'studio_animation',
  'studio_assets',
  'storage_management',
  'settings_profile',
  'settings_security',
  'settings_sessions',
  'settings_permissions',
  'settings_about',
  'backup',
  'trash',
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
  if (raw === 'resources' || raw === 'files') return 'resources_files';
  if (raw === 'docs' || raw === 'documentation') return 'resources_docs';
  if (raw === 'library' || raw === 'research') return 'resources_library';
  if (raw === 'downloads') return 'resources_downloads';
  if (raw === 'storage') return 'storage_management';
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
  const [cinematicStage, setCinematicStage] =
    useState<CinematicStage>('launch');
  const [initStepIndex, setInitStepIndex] = useState(0);
  const [pendingDataNote, setPendingDataNote] = useState<string | null>(null);
  const [startupProgress, setStartupProgress] = useState(4);
  const [startupPhase, setStartupPhase] =
    useState<SplashStagePhase>('launching');
  const [startupStatusText, setStartupStatusText] = useState<string>(
    CINEMATIC_INIT_MESSAGES[0]
  );
  const [dashboardInteractive, setDashboardInteractive] = useState(false);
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
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const quickCreateRef = useRef<HTMLDivElement | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  useEffect(() => {
    if (!quickCreateOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (quickCreateRef.current && !quickCreateRef.current.contains(e.target as Node)) {
        setQuickCreateOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickCreateOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [quickCreateOpen]);

  const toggleGroupCollapsed = (title: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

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
    Map<string, { file: File; parentType: ParentType; parentId: string }>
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

  const handleRetryStartup = useCallback(() => {
    setInitError(null);
    setInitErrorStepLabel(null);
    setDataError(null);
    setPendingDataNote(null);
    setWorkspaceReady(false);
    workspaceReadyRef.current = false;
    setDashboardInteractive(false);
    setSplashExiting(false);
    setSplashDone(false);
    setDataLoading(true);
    setCinematicStage('initializing');
    setInitStepIndex(1);
    setStartupProgress(24);
    setStartupPhase('initializing');
    setStartupStatusText(CINEMATIC_INIT_MESSAGES[1]);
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

  // 5-stage cinematic startup orchestration paired with immediate real initialization
  useEffect(() => {
    let active = true;
    const isRetry = initRetryNonce > 0;
    let stageTimerId = 0;
    let stepIntervalId = 0;
    let finalBeatTimerId = 0;
    let exitTimerId = 0;
    let revealTimerId = 0;
    let loadTimeoutId = 0;
    let transitionStarted = false;
    let failed = false;
    let currentStage: CinematicStage = isRetry ? 'initializing' : 'launch';
    let currentInitIdx = isRetry ? 1 : 0;
    let reducedMotion = false;
    const unsubs: Array<() => void> = [];

    const clearTimers = () => {
      window.clearTimeout(stageTimerId);
      window.clearTimeout(stepIntervalId);
      window.clearTimeout(finalBeatTimerId);
      window.clearTimeout(exitTimerId);
      window.clearTimeout(revealTimerId);
      window.clearTimeout(loadTimeoutId);
    };

    const syncProgress = () => {
      if (!active || failed || transitionStarted) return;
      const pct = computeCinematicProgress(
        currentStage,
        currentInitIdx,
        readinessChecksRef.current
      );
      setStartupProgress(pct);
    };

    const failStep = (stepId: StartupStepId, message: string) => {
      if (!active || transitionStarted || failed) return;
      failed = true;
      clearTimers();
      const step = getStartupStep(stepId);
      setStartupPhase('error');
      setStartupStatusText(`${step.label} failed`);
      setPendingDataNote(null);
      setInitErrorStepLabel(step.label);
      setInitError(message);
      setDataLoading(false);
    };

    const isAllReallyReady = () => {
      const checks = readinessChecksRef.current;
      const { allLoaded } = countResolvedDataSources(checks.dataSources);
      return (
        checks.configValid &&
        checks.servicesInitialized &&
        checks.storageReady &&
        allLoaded
      );
    };

    const beginStage4ZoomThrough = () => {
      if (!active || failed || transitionStarted || workspaceReadyRef.current) {
        return;
      }

      const checks = readinessChecksRef.current;
      const result = runReadinessCheck({
        configValid: checks.configValid,
        servicesInitialized: checks.servicesInitialized,
        storageReady: checks.storageReady,
        dataSources: checks.dataSources,
        logoAnimated: true,
      });

      if (!result.ready) {
        failStep(
          'readiness_check',
          `Readiness check incomplete: ${result.failedChecks.join(', ')}.`
        );
        return;
      }

      transitionStarted = true;
      clearTimers();
      currentStage = 'transition';
      setPendingDataNote(null);
      setDataLoading(false);
      setCinematicStage('transition');
      setInitStepIndex(7);
      setStartupPhase('transitioning');
      setStartupProgress(100);
      setStartupStatusText(CINEMATIC_INIT_MESSAGES[7]);

      // Mount dashboard underneath the dark obsidian splash before it dissolves
      setWorkspaceReady(true);
      workspaceReadyRef.current = true;
      setSplashExiting(true);

      const exitMs = reducedMotion ? 260 : STAGE4_TRANSITION_MS;
      exitTimerId = window.setTimeout(() => {
        if (!active) return;
        currentStage = 'reveal';
        setCinematicStage('reveal');
        setStartupPhase('ready');
        setSplashDone(true);
      }, exitMs);

      const revealSettledMs = exitMs + (reducedMotion ? 80 : STAGE5_REVEAL_MS);
      revealTimerId = window.setTimeout(() => {
        if (!active) return;
        setDashboardInteractive(true);
      }, revealSettledMs);
    };

    const updatePendingNote = () => {
      if (!active || failed || transitionStarted) return;
      if (currentStage === 'initializing' && currentInitIdx >= 4) {
        const note = buildPendingDataNote(readinessChecksRef.current.dataSources);
        setPendingDataNote(note || null);
      } else {
        setPendingDataNote(null);
      }
    };

    const scheduleNextInitStep = () => {
      window.clearTimeout(stepIntervalId);
      if (!active || failed || transitionStarted) return;
      if (currentStage !== 'initializing') return;

      stepIntervalId = window.setTimeout(() => {
        if (!active || failed || transitionStarted) return;

        // Already at final message ("Almost Ready...") -> enter Stage 4 transition
        if (currentInitIdx >= 7) {
          if (isAllReallyReady()) {
            beginStage4ZoomThrough();
          }
          return;
        }

        const nextIdx = currentInitIdx + 1;
        const gateOk = isInitStepGateSatisfied(nextIdx, readinessChecksRef.current);

        if (!gateOk) {
          // Honestly hold at current step while real initialization or data loading finishes
          updatePendingNote();
          syncProgress();
          scheduleNextInitStep();
          return;
        }

        currentInitIdx = nextIdx;
        setInitStepIndex(currentInitIdx);
        setStartupStatusText(CINEMATIC_INIT_MESSAGES[currentInitIdx]);
        setStartupPhase(
          currentInitIdx === 7
            ? 'verifying'
            : currentInitIdx >= 4
              ? 'loading_data'
              : currentInitIdx === 3
                ? 'storage'
                : 'initializing'
        );
        updatePendingNote();
        syncProgress();

        if (currentInitIdx === 7) {
          // Give "Almost Ready..." one clean cinematic beat before zoom-through
          finalBeatTimerId = window.setTimeout(() => {
            if (!active || failed || transitionStarted) return;
            beginStage4ZoomThrough();
          }, STAGE3_STEP_MS);
        } else {
          scheduleNextInitStep();
        }
      }, STAGE3_STEP_MS);
    };

    const enterStage3Initializing = (startIdx = 0) => {
      if (!active || failed || transitionStarted) return;
      currentStage = 'initializing';
      currentInitIdx = startIdx;
      setCinematicStage('initializing');
      setInitStepIndex(startIdx);
      setStartupPhase('initializing');
      setStartupStatusText(CINEMATIC_INIT_MESSAGES[startIdx]);
      syncProgress();
      scheduleNextInitStep();
    };

    const onRealDataUpdated = () => {
      if (!active || failed || transitionStarted) return;
      syncProgress();
      updatePendingNote();

      if (isAllReallyReady()) {
        setPendingDataNote(null);
        // Under reduced motion, enter the dashboard right away with zero multi-second wait
        if (reducedMotion) {
          beginStage4ZoomThrough();
          return;
        }
        // If Stage 3 was honestly holding on step 6 waiting for slow data, advance to "Almost Ready..." immediately
        if (currentStage === 'initializing' && currentInitIdx === 6) {
          window.clearTimeout(stepIntervalId);
          currentInitIdx = 7;
          setInitStepIndex(7);
          setStartupPhase('verifying');
          setStartupStatusText(CINEMATIC_INIT_MESSAGES[7]);
          setStartupProgress(98);
          finalBeatTimerId = window.setTimeout(() => {
            if (!active || failed || transitionStarted) return;
            beginStage4ZoomThrough();
          }, 520);
        }
      }
    };

    const runStartup = async () => {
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
      setPendingDataNote(null);
      setDashboardInteractive(false);

      const env = detectLaunchEnvironment();
      reducedMotion = env.prefersReducedMotion;
      setIsStandalonePwa(env.isStandalonePwa);
      setIsOnline(env.isOnline);

      // Start visual cinematic timeline immediately in parallel with real init
      if (reducedMotion) {
        currentStage = 'initializing';
        currentInitIdx = 1;
        setCinematicStage('initializing');
        setInitStepIndex(1);
        setStartupPhase('initializing');
        setStartupStatusText(CINEMATIC_INIT_MESSAGES[1]);
      } else if (isRetry) {
        enterStage3Initializing(1);
      } else {
        // Stage 1: Application Launch (0 -> 1.6s)
        currentStage = 'launch';
        currentInitIdx = 0;
        setCinematicStage('launch');
        setInitStepIndex(0);
        setStartupPhase('launching');
        setStartupStatusText(CINEMATIC_INIT_MESSAGES[0]);
        setStartupProgress(4);

        stageTimerId = window.setTimeout(() => {
          if (!active || failed || transitionStarted) return;
          // Stage 2: Logo Zoom-In (1.6s -> 3.6s)
          currentStage = 'zoom_in';
          setCinematicStage('zoom_in');
          setStartupPhase('zoom_in');
          syncProgress();

          stageTimerId = window.setTimeout(() => {
            if (!active || failed || transitionStarted) return;
            // Stage 3: Sequential Application Initialization (8 messages)
            enterStage3Initializing(0);
          }, STAGE2_ZOOM_IN_MS);
        }, STAGE1_LAUNCH_MS);
      }

      // REAL INITIALIZATION (runs immediately at t = 0, never delayed by cinematic stages)
      const configCheck = validateFirebaseConfig();
      if (!configCheck.ok) {
        const missingList = configCheck.missingFields.join(', ');
        const hint = configCheck.missingFields.includes('firestoreDatabaseId')
          ? ' Add your actual Firestore database ID as "firestoreDatabaseId" in firebase-applet-config.json (or "(default)" if your project uses the default database) and reload.'
          : ' Verify firebase-applet-config.json contains all required Firebase project settings and reload.';
        failStep(
          'initialization',
          `Missing required configuration: ${missingList}.${hint}`
        );
        return;
      }
      readinessChecksRef.current.configValid = true;
      syncProgress();

      try {
        loadAudioFeedbackSettings();
        setDisplayName(loadPersonalDisplayName());
        readinessChecksRef.current.servicesInitialized = true;
        syncProgress();
      } catch (err) {
        failStep(
          'initialization',
          getFriendlyErrorMessage(err) || 'Failed to load essential services.'
        );
        return;
      }

      if (!active || failed) return;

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
      if (!active || failed) return;
      if (!connection.ok && connection.offline && !env.isOnline) {
        failStep(
          'storage_initialization',
          'No internet connection detected. Connect to the internet to load your workspace.'
        );
        return;
      }

      readinessChecksRef.current.storageReady = true;
      syncProgress();

      loadTimeoutId = window.setTimeout(() => {
        if (!active || transitionStarted || workspaceReadyRef.current || failed) return;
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
        onRealDataUpdated();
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

  const totalStorageBytes = useMemo(
    () => attachments.reduce((sum, a) => sum + (a.fileSize || 0), 0),
    [attachments]
  );

  const navGroups: { title: string; items: NavGroupItem[] }[] = useMemo(
    () => [
      {
        title: 'WORKSPACE',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'project_overview', label: 'Project Overview', icon: Layers },
          {
            id: 'projects_all',
            label: 'All Projects',
            count: projects.length,
            icon: FolderKanban,
          },
          { id: 'ideas', label: 'Project Ideas', count: ideas.length, icon: Lightbulb },
          { id: 'projects_timeline', label: 'Project Timeline', icon: CalendarRange },
        ],
      },
      {
        title: 'PROJECT MANAGEMENT',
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
          {
            id: 'tasks_activities',
            label: 'Tasks & Activities',
            count: activities.length,
            icon: Activity,
          },
          { id: 'kanban', label: 'Workflow Board', icon: Kanban },
          { id: 'project_updates', label: 'Project Updates', icon: History },
          { id: 'calendar', label: 'Project Calendar', icon: CalendarDays },
          { id: 'reports_analytics', label: 'Reports & Analytics', icon: BarChart3 },
          {
            id: 'projects_archived',
            label: 'Archived',
            count: projects.filter((p) => p.status === 'archived').length,
            icon: Archive,
          },
        ],
      },
      {
        title: 'KNOWLEDGE & RESOURCES',
        items: [
          { id: 'resources_docs', label: 'Documentation', icon: BookOpen },
          { id: 'resources_library', label: 'Research Library', icon: Library },
          { id: 'resources_references', label: 'Technical References', icon: Code2 },
          {
            id: 'resources_files',
            label: 'Files & Assets',
            count: attachments.length,
            icon: FolderOpen,
          },
          { id: 'resources_downloads', label: 'Downloads', icon: Download },
        ],
      },
      {
        title: 'CREATIVE STUDIO',
        items: [
          {
            id: 'studio_3d',
            label: '3D Design Studio',
            count: studioScenes.length > 0 ? studioScenes.length : undefined,
            icon: Box,
          },
          { id: 'studio_animation', label: 'Animation Studio', icon: Film },
          { id: 'studio_assets', label: 'Creative Assets', icon: Boxes },
        ],
      },
      {
        title: 'SYSTEM',
        items: [
          {
            id: 'settings_profile',
            label: 'Settings',
            icon: Settings,
          },
          { id: 'storage_management', label: 'Storage Management', icon: HardDrive },
          { id: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
          { id: 'settings_permissions', label: 'Permissions', icon: Shield },
          {
            id: 'trash',
            label: 'Trash',
            count: trashItems.length,
            icon: Trash2,
          },
          { id: 'settings_about', label: 'About D Hub Studio', icon: Info },
        ],
      },
    ],
    [
      projects,
      ideas,
      attachments.length,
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

  // Handlers for Project CRUD (Save Project only associates already-uploaded file references)
  const handleProjectSubmit = async (
    input: ProjectFormInput,
    associatedAttachmentIds: string[],
    selectedCarriedAttachments: Attachment[]
  ) => {
    const nextProgress =
      input.status === 'completed' ? 100 : clampProgress(input.progressPercentage);
    const prevProgress =
      projectModal.mode === 'edit' && projectModal.project
        ? getDisplayProgress(projectModal.project)
        : 0;
    const reached100Now = nextProgress >= 100 && prevProgress < 100;

    try {
      if (projectModal.mode === 'edit' && projectModal.project) {
        await updateProject(
          PERSONAL_OWNER_ID,
          projectModal.project.id,
          input,
          associatedAttachmentIds,
          attachments,
          projectModal.project
        );
        if (reached100Now) {
          triggerMilestoneConfetti();
          pushToast('success', `Milestone reached 100% on "${input.title}"!`);
        } else {
          playFeedbackSound('project_updated');
          pushToast('success', 'Project updated successfully.');
        }
        setProjectModal({ open: false, mode: 'create' });
      } else if (projectModal.mode === 'convert' && projectModal.sourceIdea) {
        const newId = await createProject(
          PERSONAL_OWNER_ID,
          input,
          associatedAttachmentIds,
          selectedCarriedAttachments,
          projectModal.sourceIdea.id,
          projectModal.sourceIdea.title
        );
        if (reached100Now) {
          triggerMilestoneConfetti();
          pushToast('success', `Idea converted & reached 100% on "${input.title}"!`);
        } else {
          playFeedbackSound('project_created');
          pushToast('success', 'Idea converted to project successfully.');
        }
        setProjectModal({ open: false, mode: 'create' });
        setActiveNav('projects_all');
        setSelectedIdeaId(null);
        setSelectedProjectId(newId);
      } else {
        const newId = await createProject(
          PERSONAL_OWNER_ID,
          input,
          associatedAttachmentIds,
          []
        );
        if (reached100Now) {
          triggerMilestoneConfetti();
          pushToast('success', `Project "${input.title}" created at 100% completion!`);
        } else {
          playFeedbackSound('project_created');
          pushToast('success', 'Project created successfully.');
        }
        setProjectModal({ open: false, mode: 'create' });
        setActiveNav('projects_all');
        setSelectedProjectId(newId);
      }
      clearCompletedUploads();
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

  // Direct Firebase Storage Attachment Upload, Retry, Detach & Delete
  const handleUploadAttachmentsToParent = async (
    parentType: ParentType,
    parentId: string,
    files: File[]
  ): Promise<{ succeeded: string[]; failed: Array<{ file: File; error: string }> }> => {
    const validFiles: File[] = [];
    const failedValidation: Array<{ file: File; error: string }> = [];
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
        failedValidation.push({ file, error: err });
        pushToast('error', err);
      } else {
        validFiles.push(file);
      }
    }
    if (validFiles.length === 0) {
      return { succeeded: [], failed: failedValidation };
    }

    const normalizedParentId = parentType === 'standalone' ? '' : parentId;
    const parentAttachments = attachments.filter((a) =>
      parentType === 'standalone'
        ? a.parentType === 'standalone'
        : a.parentType === parentType && a.parentId === normalizedParentId
    );
    clearCompletedUploads();

    for (const file of validFiles) {
      uploadFilesRef.current.set(buildFileKey(file), {
        file,
        parentType,
        parentId: normalizedParentId,
      });
    }

    const { succeeded, failed } = await uploadAttachmentsWithConcurrency(
      PERSONAL_OWNER_ID,
      parentType,
      normalizedParentId,
      validFiles,
      parentAttachments,
      handleUploadProgressUpdate
    );

    if (succeeded.length > 0) {
      pushToast(
        'success',
        succeeded.length === 1 && validFiles.length === 1
          ? `"${validFiles[0].name}" uploaded to Firebase Storage.`
          : `${succeeded.length} of ${validFiles.length} files uploaded to Firebase Storage.`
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

    return { succeeded, failed: [...failedValidation, ...failed] };
  };

  const handleRetryUpload = async (fileKey: string) => {
    const cached = uploadFilesRef.current.get(fileKey);
    if (!cached) {
      pushToast('error', 'Please re-select this file to retry uploading.');
      return;
    }
    const parentAttachments = attachments.filter((a) =>
      cached.parentType === 'standalone'
        ? a.parentType === 'standalone'
        : a.parentType === cached.parentType && a.parentId === cached.parentId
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

  const handleDetachSingleAttachment = async (attachmentId: string) => {
    try {
      await detachAttachmentReference(attachmentId);
      pushToast('info', 'File reference removed. The file remains stored in Files & Assets.');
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
          cinematicStage={cinematicStage}
          initStepIndex={initStepIndex}
          progress={startupProgress}
          statusText={startupStatusText}
          pendingDataNote={pendingDataNote}
          stagePhase={startupPhase}
          isOnline={isOnline}
          isStandalonePwa={isStandalonePwa}
          errorStepLabel={initErrorStepLabel}
          errorMessage={initError}
          onRetry={handleRetryStartup}
          exiting={splashExiting}
        />
      )}
    </AnimatePresence>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0C120F]/95 backdrop-blur-xl border-r border-[#DCE5DF] dark:border-white/[0.06]">
      {/* Brand + Collapse Toggle */}
      <div
        className={`h-16 border-b border-[#DCE5DF] dark:border-white/[0.06] flex items-center shrink-0 ${
          sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-left cursor-pointer min-w-0"
          >
            <DHubLogo size="sm" showWordmark subtitle="INNOVATE" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#526158] dark:text-[#A0ADA6] hover:text-[#17231D] dark:hover:text-[#F5F7F6] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Collapsible Navigation Groups */}
      <nav
        aria-label="Primary sidebar navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-4"
      >
        {navGroups.map((group) => {
          const isCollapsedGroup = Boolean(collapsedGroups[group.title]);
          return (
            <div key={group.title} className="space-y-1">
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroupCollapsed(group.title)}
                  aria-expanded={!isCollapsedGroup}
                  className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-bold text-[#718078] dark:text-[#A0ADA6]/80 hover:text-[#17231D] dark:hover:text-[#F5F7F6] uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  <span className="truncate">{group.title}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                      isCollapsedGroup ? '-rotate-90' : ''
                    }`}
                  />
                </button>
              )}
              {(!isCollapsedGroup || sidebarCollapsed) && (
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
                        className={`relative w-full flex items-center gap-2 px-3 py-2 text-[13px] rounded-xl transition-all cursor-pointer ${
                          sidebarCollapsed ? 'justify-center' : 'justify-between'
                        } ${
                          isActive
                            ? 'bg-[#E1F7EE] dark:bg-[#00D995]/[0.12] text-[#007B56] dark:text-[#00D995] font-semibold'
                            : 'text-[#526158] dark:text-[#A0ADA6] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.05] hover:text-[#17231D] dark:hover:text-[#F5F7F6] font-medium'
                        }`}
                      >
                        {isActive && !sidebarCollapsed && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#009F70] dark:bg-[#00D995]"
                          />
                        )}
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive
                                ? 'text-[#009F70] dark:text-[#00D995]'
                                : 'text-[#718078] dark:text-[#A0ADA6]/80'
                            }`}
                          />
                          {!sidebarCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {!sidebarCollapsed && typeof item.count === 'number' && (
                          <span
                            className={`text-[11px] font-mono tabular-nums shrink-0 ${
                              isActive
                                ? 'text-[#007B56] dark:text-[#00D995]'
                                : 'text-[#718078] dark:text-[#A0ADA6]/70'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Personal Workspace Footer */}
      <div className="p-3 border-t border-[#DCE5DF] dark:border-white/[0.06] shrink-0">
        {!sidebarCollapsed ? (
          <button
            type="button"
            onClick={() => handleNavigate('settings_profile')}
            title="Open Profile & Settings"
            className="w-full flex items-center gap-2.5 text-left px-2.5 py-2 rounded-xl hover:bg-[#F4F7F5] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-[#E1F7EE] dark:bg-[#00D995]/15 text-[#009F70] dark:text-[#00D995] flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-[#17231D] dark:text-[#F5F7F6] truncate">
                {displayName || DEFAULT_PERSONAL_WORKSPACE_NAME}
              </span>
              <span className="block text-[11px] text-[#526158] dark:text-[#A0ADA6] truncate">
                Personal Workspace
              </span>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleNavigate('settings_profile')}
            title="Open Profile & Settings"
            aria-label="Open Profile & Settings"
            className="p-2 text-[#526158] dark:text-[#A0ADA6] hover:text-[#009F70] dark:hover:text-[#00D995] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer mx-auto flex"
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
      const projectActivities = activities.filter(
        (a) => a.entityType === 'project' && a.entityId === selectedProject.id
      );
      return (
        <ProjectDetailView
          ownerId={PERSONAL_OWNER_ID}
          project={selectedProject}
          sourceIdea={sourceIdea}
          attachments={projectAttachments}
          activities={projectActivities}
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
          onUploadFiles={async (files) => {
            await handleUploadAttachmentsToParent('project', selectedProject.id, files);
          }}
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
          onUploadFiles={async (files) => {
            await handleUploadAttachmentsToParent('idea', selectedIdea.id, files);
          }}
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
            ownerId={PERSONAL_OWNER_ID}
            projects={projects}
            activities={activities}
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
            onAddIdea={() => setIdeaModal({ open: true, mode: 'create' })}
            onUploadResource={() => handleNavigate('resources_files')}
            onError={(msg) => pushToast('error', msg)}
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
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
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
      case 'resources_docs':
      case 'resources_library':
      case 'resources_references':
      case 'resources_files':
      case 'resources_downloads': {
        const modeMap = {
          resources_docs: 'docs',
          resources_library: 'library',
          resources_references: 'references',
          resources_files: 'files',
          resources_downloads: 'downloads',
        } as const;
        return (
          <ResourcesHubView
            mode={modeMap[activeNav]}
            ownerId={PERSONAL_OWNER_ID}
            projects={projects}
            ideas={ideas}
            attachments={attachments}
            uploadProgress={uploadProgress}
            onUploadToParent={async (parentType, parentId, files) => {
              await handleUploadAttachmentsToParent(parentType, parentId, files);
            }}
            onDeleteAttachment={handleDeleteSingleAttachment}
            onOpenProject={openProjectDetail}
            onOpenIdea={openIdeaDetail}
            onCreateProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
            onPauseUpload={handlePauseUpload}
            onResumeUpload={handleResumeUpload}
            onCancelUpload={handleCancelUpload}
            onRetryUpload={(key) => void handleRetryUpload(key)}
            onDismissUpload={handleDismissUpload}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        );
      }
      case 'storage_management':
        return (
          <StorageManagementView
            projects={projects}
            ideas={ideas}
            attachments={attachments}
            trashItems={trashItems}
            studioScenes={studioScenes}
            onNavigate={handleNavigate}
            onSelectProject={openProjectDetail}
          />
        );
      case 'studio_3d':
      case 'studio_animation':
      case 'studio_assets':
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

  const isStudioRoute =
    !selectedProject &&
    !selectedIdea &&
    (activeNav === 'studio_3d' ||
      activeNav === 'studio_animation' ||
      activeNav === 'studio_assets');

  // Strictly prevent rendering the dashboard DOM before essential initialization & readiness complete
  return (
    <>
      {workspaceReady && (
        <motion.div
          initial={dashboardInteractive ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{
            duration: STAGE5_REVEAL_MS / 1000,
            delay: splashExiting ? 0.34 : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={`min-h-screen bg-[#F4F7F5] dark:bg-[#080B0A] dh-ambient-backdrop text-slate-900 dark:text-[#F5F7F6] flex ${
            splashDone ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
      {/* Desktop Fixed Collapsible Sidebar */}
      <motion.aside
        initial={dashboardInteractive ? false : { opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{
          duration: 0.52,
          delay: splashExiting ? 0.42 : 0,
          ease: [0.16, 1, 0.3, 1],
        }}
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 z-20 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {sidebarContent}
      </motion.aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Sticky Header */}
        <motion.header
          initial={dashboardInteractive ? false : { opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.48,
            delay: splashExiting ? 0.48 : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="hidden lg:flex sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#0C120F]/85 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.06] px-6 items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4 flex-1 min-w-0">
            {sidebarCollapsed && (
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className="cursor-pointer shrink-0"
              >
                <DHubLogo size="sm" showWordmark />
              </button>
            )}
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              className="flex-1 max-w-md flex items-center justify-between gap-3 px-3.5 h-10 text-sm text-slate-500 dark:text-[#929E98] bg-slate-100/80 dark:bg-[#101613] hover:bg-slate-200/70 dark:hover:bg-[#141D19] border border-slate-200 dark:border-white/[0.07] rounded-xl transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-4 h-4 text-slate-400 dark:text-[#929E98] shrink-0" />
                <span className="truncate">
                  Search projects, ideas, resources...
                </span>
              </span>
              <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-[#929E98] shrink-0">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Storage Indicator */}
            <button
              type="button"
              onClick={() => handleNavigate('storage_management')}
              title="Open Storage Management"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 h-9 text-xs font-mono tabular-nums text-slate-600 dark:text-[#929E98] hover:text-[#00825A] dark:hover:text-[#00D995] bg-slate-100/80 dark:bg-[#101613] border border-slate-200 dark:border-white/[0.07] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <HardDrive className="w-3.5 h-3.5 shrink-0" />
              <span>{formatBytes(totalStorageBytes)}</span>
            </button>

            <PWAInstallButton variant="header" />
            <ThemeToggle variant="header" />

            {/* Quick Create Dropdown */}
            <div ref={quickCreateRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={quickCreateOpen}
                onClick={() => setQuickCreateOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_20px_-6px_rgba(0,217,149,0.5)]"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                Quick Create
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {quickCreateOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      setProjectModal({
                        open: true,
                        mode: 'create',
                        defaultStatus: 'in_progress',
                      });
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-[#17231D] dark:text-[#F5F7F6] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.06] rounded-xl cursor-pointer"
                  >
                    <FolderKanban className="w-4 h-4 text-[#009F70] dark:text-[#00D995]" />
                    New Project
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      setIdeaModal({ open: true, mode: 'create' });
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-[#17231D] dark:text-[#F5F7F6] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.06] rounded-xl cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4 text-[#008A77] dark:text-[#00BFA5]" />
                    New Idea
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      handleNavigate('resources_files');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-[#17231D] dark:text-[#F5F7F6] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.06] rounded-xl cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#009F70] dark:text-[#00D995]" />
                    Upload Resource
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setQuickCreateOpen(false);
                      handleNavigate('studio_3d');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium text-[#17231D] dark:text-[#F5F7F6] hover:bg-[#F4F7F5] dark:hover:bg-white/[0.06] rounded-xl cursor-pointer"
                  >
                    <Box className="w-4 h-4 text-[#008A77] dark:text-[#00BFA5]" />
                    Launch 3D Studio
                  </button>
                </div>
              )}
            </div>

            {/* Subtle Personal Workspace Indicator */}
            <button
              type="button"
              onClick={() => handleNavigate('settings_profile')}
              title="Personal Workspace Settings"
              className="hidden 2xl:inline-flex items-center gap-2 pl-2 pr-3 h-9 rounded-xl text-xs font-medium text-slate-700 dark:text-[#F5F7F6] hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-lg bg-[#00D995]/15 text-[#00825A] dark:text-[#00D995] flex items-center justify-center">
                <User className="w-3.5 h-3.5" />
              </span>
              <span className="max-w-[140px] truncate">{workspaceSubtitle}</span>
            </button>
          </div>
        </motion.header>

        {/* Mobile Sticky Top Bar */}
        <motion.header
          initial={dashboardInteractive ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.48,
            delay: splashExiting ? 0.46 : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="lg:hidden sticky top-0 z-30 min-h-14 bg-white/90 dark:bg-[#0C120F]/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/[0.06] px-3 sm:px-5 py-2 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMoreMenuOpen(true)}
              aria-label="Open navigation menu"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-[#F5F7F6] hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="min-w-0 flex items-center min-h-[40px] text-left cursor-pointer"
            >
              <DHubLogo size="sm" showWordmark />
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton variant="compact" />
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label="Open global search"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-700 dark:text-[#F5F7F6] hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-xl transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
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
              aria-label="New project"
              className="inline-flex items-center justify-center gap-1 px-2.5 min-h-[38px] text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden xs:inline">New</span>
            </button>
          </div>
        </motion.header>

        <motion.main
          initial={dashboardInteractive ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.56,
            delay: splashExiting ? 0.52 : 0,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={
            isStudioRoute
              ? 'w-full h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-4rem)] min-h-[540px] min-w-0 flex flex-col overflow-hidden'
              : 'flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto'
          }
        >
          {dataError && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/25 flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{dataError}</span>
            </div>
          )}

          {renderMainContent()}
        </motion.main>

        {!isStudioRoute && (
          <div className="pb-16 lg:pb-0">
            <FooterCopyright variant="workspace" />
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0C120F]/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/[0.06] grid grid-cols-6 pb-[env(safe-area-inset-bottom)]"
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
                  ? 'text-[#00825A] dark:text-[#00D995] font-semibold'
                  : 'text-slate-500 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6] font-medium'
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
              ? 'text-[#00825A] dark:text-[#00D995] font-semibold'
              : 'text-slate-500 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-[#F5F7F6] font-medium'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Slide-Out Navigation Drawer */}
      {moreMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation drawer"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[84vw] max-w-xs h-full bg-white dark:bg-[#0C120F] border-r border-slate-200 dark:border-white/[0.08] flex flex-col shadow-2xl"
          >
            <div className="px-4 h-16 border-b border-slate-200 dark:border-white/[0.06] flex items-center justify-between shrink-0">
              <DHubLogo size="sm" showWordmark subtitle="INNOVATE" />
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                aria-label="Close navigation menu"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-500 dark:text-[#929E98] hover:text-slate-900 dark:hover:text-white rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Mobile Quick Actions */}
              <div className="grid grid-cols-2 gap-2">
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
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] text-xs font-bold text-[#051510] bg-[#00D995] hover:bg-[#1ceba8] rounded-xl cursor-pointer"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  Project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setIdeaModal({ open: true, mode: 'create' });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[42px] text-xs font-medium text-slate-700 dark:text-[#F5F7F6] bg-slate-100 dark:bg-[#141D19] border border-slate-200 dark:border-white/[0.08] rounded-xl cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Idea
                </button>
              </div>

              {navGroups.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="px-2 text-[10px] font-bold text-slate-400 dark:text-[#929E98]/80 uppercase tracking-[0.14em]">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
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
                          className={`w-full flex items-center justify-between gap-2 px-3 min-h-[42px] text-sm rounded-xl transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#00D995]/[0.12] text-[#00734F] dark:text-[#00D995] font-semibold'
                              : 'text-slate-700 dark:text-[#929E98] hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-[#F5F7F6]'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive
                                  ? 'text-[#00825A] dark:text-[#00D995]'
                                  : 'text-slate-400 dark:text-[#929E98]/80'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.count === 'number' && (
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                isActive
                                  ? 'text-[#00825A] dark:text-[#00D995]'
                                  : 'text-slate-400 dark:text-[#929E98]/70'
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

              {/* Storage & Personal Workspace */}
              <div className="pt-3 border-t border-[#DCE5DF] dark:border-white/[0.06] space-y-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('storage_management')}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#F4F7F5] dark:bg-[#141D19] border border-[#DCE5DF] dark:border-white/[0.07] text-xs cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-[#526158] dark:text-[#A0ADA6]">
                    <HardDrive className="w-3.5 h-3.5 text-[#009F70] dark:text-[#00D995]" />
                    Storage used
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#17231D] dark:text-[#F5F7F6]">
                    {formatBytes(totalStorageBytes)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('settings_profile')}
                  className="w-full flex items-center gap-2.5 text-left px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#00D995]/15 text-[#00825A] dark:text-[#00D995] flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-900 dark:text-[#F5F7F6] truncate">
                      {displayName || DEFAULT_PERSONAL_WORKSPACE_NAME}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-[#929E98] truncate">
                      Personal Workspace · Settings
                    </span>
                  </span>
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
        allAttachments={attachments}
        carriedAttachments={carriedIdeaAttachments}
        techSuggestions={projectTechSuggestions}
        uploadProgress={uploadProgress}
        onUploadFilesImmediate={handleUploadAttachmentsToParent}
        onDetachAttachment={handleDetachSingleAttachment}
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
