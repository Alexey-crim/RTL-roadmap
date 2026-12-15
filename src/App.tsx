import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CloudUpload,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Sun,
  Timer,
  Undo2,
  WifiOff,
} from 'lucide-react';
import {
  AcceptanceChecklist,
  ActiveView,
  BaseRoadmapTask,
  CompetencyId,
  CustomTaskFormValues,
  CustomTaskRecord,
  DEFAULT_CHECKLIST,
  DEFAULT_SKILL_RATINGS,
  LevelSnapshotRecord,
  LevelSnapshotSource,
  MergedRoadmapTask,
  normalizeSkillRatings,
  ROADMAP_CSV_PATH,
  ROADMAP_SECTIONS,
  ROADMAP_STAGES,
  sanitizeSkillLevel,
  SkillRatingsMap,
  TaskOverride,
  TrackPreference,
  UserPreferences,
} from './types/roadmap';
import { exportRoadmapToCsv, parseRoadmapCsv } from './lib/csvParser';
import {
  computeHeatmapGrid,
  computePaceSeries,
  computeStageStats,
  computeSummary,
  computeWeekStats,
  findActiveFocusWeek,
  getNextFocusTasks,
  getTodayIsoLocal,
  matchesTrackFilter,
  mergeTasksWithOverridesAndCustom,
} from './lib/analytics';
import { computeEngineeringLevelProfile } from './lib/levelAnalytics';
import {
  buildBoostCustomTaskRecords,
  computeBoostPackStatuses,
  MarketBoostPackId,
} from './lib/careerGrades';
import {
  CareerTrackingStore,
  computeHonestReadinessAudit,
  readCareerTrackingStore,
  saveCareerTrackingStore,
} from './lib/marketIntel';
import {
  auth,
  batchUpdateTaskDatesInCloud,
  batchUploadLocalData,
  createCustomTaskInCloud,
  deleteCustomTaskInCloud,
  deleteTaskStateOverride,
  isOfflineFirestoreError,
  saveAllSkillRatingsInCloud,
  saveLevelSnapshotInCloud,
  saveSkillRatingInCloud,
  saveTaskState,
  signInWithGoogle,
  signOutUser,
  subscribeCustomTasks,
  subscribeLevelSnapshots,
  subscribeSkillRatings,
  subscribeTaskStates,
  subscribeUserProfile,
  testConnection,
  updateCustomTaskMetadataInCloud,
  updateCustomTaskProgressInCloud,
  updateUserProfile,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { WeeksView } from './components/WeeksView';
import { TasksTableView } from './components/TasksTableView';
import { ReviewQueueView } from './components/ReviewQueueView';
import { SkillsMatrixView } from './components/SkillsMatrixView';
import { MarketAndTrackingView } from './components/MarketAndTrackingView';
import { TaskDetailDrawer } from './components/TaskDetailDrawer';
import { CustomTaskModal } from './components/CustomTaskModal';
import { CalibrationModal } from './components/CalibrationModal';
import { SmartRescheduleModal } from './components/SmartRescheduleModal';
import { InterviewDrillModal } from './components/InterviewDrillModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { SmartReschedulePlan } from './lib/smartScheduler';
import {
  DrillCategory,
  DrillProgressMap,
  readDrillProgress,
  saveDrillProgress,
} from './lib/interviewDrill';
import {
  computeSkillInterviewDiagnostics,
  computeTopicDeepDiagnostics,
} from './lib/topicDiagnostics';

const LOCAL_OVERRIDES_KEY = 'yadro_rtl_roadmap_overrides_v1';
const LOCAL_CUSTOM_TASKS_KEY = 'yadro_rtl_roadmap_custom_tasks_v1';
const LOCAL_PREFS_KEY = 'yadro_rtl_roadmap_prefs_v1';
const LOCAL_THEME_KEY = 'yadro_rtl_roadmap_theme_v2';
const LOCAL_SKILL_RATINGS_KEY = 'yadro_rtl_roadmap_skill_ratings_v1';
const LOCAL_LEVEL_SNAPSHOTS_KEY = 'yadro_rtl_roadmap_level_snapshots_v1';
const LOCAL_FOCUS_LOG_KEY = 'yadro_rtl_focus_minutes_by_day_v1';

function readFocusMinutesMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LOCAL_FOCUS_LOG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

const DEFAULT_PREFS: UserPreferences = {
  selectedTrack: 'all',
  includeReserve: false,
  dailyTargetMinutes: 120,
};

function readLocalOverrides(): Record<string, TaskOverride> {
  try {
    const raw = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function readLocalCustomTasks(): CustomTaskRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_CUSTOM_TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readLocalPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      selectedTrack:
        parsed?.selectedTrack === 'cpu' || parsed?.selectedTrack === 'asic'
          ? parsed.selectedTrack
          : 'all',
      includeReserve: Boolean(parsed?.includeReserve),
      dailyTargetMinutes:
        typeof parsed?.dailyTargetMinutes === 'number' ? parsed.dailyTargetMinutes : 120,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function readLocalSkillRatings(): { ratings: SkillRatingsMap; calibrated: boolean } {
  try {
    const raw = localStorage.getItem(LOCAL_SKILL_RATINGS_KEY);
    if (!raw) return { ratings: { ...DEFAULT_SKILL_RATINGS }, calibrated: false };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.ratings) {
      return {
        ratings: normalizeSkillRatings(parsed.ratings as Partial<Record<string, unknown>>),
        calibrated: Boolean(parsed.calibrated),
      };
    }
    return {
      ratings: normalizeSkillRatings(parsed as Partial<Record<string, unknown>>),
      calibrated: true,
    };
  } catch {
    return { ratings: { ...DEFAULT_SKILL_RATINGS }, calibrated: false };
  }
}

function readLocalLevelSnapshots(): LevelSnapshotRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEVEL_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getViewBreadcrumbLabel(view: ActiveView, selectedWeek: string): string {
  switch (view) {
    case 'overview':
      return 'Сегодня и обзор';
    case 'weeks':
      return selectedWeek;
    case 'tasks':
      return 'Все задачи';
    case 'review':
      return 'На повтор';
    case 'skills':
      return 'Уровень и шансы';
    case 'market':
      return 'Рынок и найм';
  }
}

function makeCustomTaskId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `custom_${Date.now().toString(36)}_${rand}`;
}

function RoadmapWorkspace() {
  const [baseTasks, setBaseTasks] = useState<BaseRoadmapTask[]>([]);
  const [csvLoading, setCsvLoading] = useState(true);
  const [csvError, setCsvError] = useState<string | null>(null);

  // Auth & Cloud sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [cloudOffline, setCloudOffline] = useState(false);
  const [offlineBannerDismissed, setOfflineBannerDismissed] = useState(false);
  const [retryingCloud, setRetryingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Overrides, Custom Tasks & Preferences
  const [localOverrides, setLocalOverrides] = useState<Record<string, TaskOverride>>(() =>
    readLocalOverrides()
  );
  const [localCustomTasks, setLocalCustomTasks] = useState<CustomTaskRecord[]>(() =>
    readLocalCustomTasks()
  );
  const [cloudOverrides, setCloudOverrides] = useState<Record<string, TaskOverride>>({});
  const [cloudCustomTasks, setCloudCustomTasks] = useState<CustomTaskRecord[]>([]);
  const [prefs, setPrefs] = useState<UserPreferences>(() => readLocalPrefs());

  // Engineering Level & Calibration state
  const [localSkillState, setLocalSkillState] = useState<{
    ratings: SkillRatingsMap;
    calibrated: boolean;
  }>(() => readLocalSkillRatings());
  const [localLevelSnapshots, setLocalLevelSnapshots] = useState<LevelSnapshotRecord[]>(() =>
    readLocalLevelSnapshots()
  );
  const [cloudSkillRatings, setCloudSkillRatings] = useState<SkillRatingsMap>({
    ...DEFAULT_SKILL_RATINGS,
  });
  const [cloudSkillIds, setCloudSkillIds] = useState<Set<CompetencyId>>(() => new Set());
  const [cloudLevelSnapshots, setCloudLevelSnapshots] = useState<LevelSnapshotRecord[]>([]);
  const [cloudLevelHydrated, setCloudLevelHydrated] = useState(false);
  const [calibrationModalOpen, setCalibrationModalOpen] = useState(false);
  const [savingLevel, setSavingLevel] = useState(false);
  const [addingBoostId, setAddingBoostId] = useState<MarketBoostPackId | null>(null);
  const [careerTracking, setCareerTracking] = useState<CareerTrackingStore>(() =>
    readCareerTrackingStore()
  );

  // Navigation & UI state
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [selectedWeekName, setSelectedWeekName] = useState<string>('Неделя 02');
  const [highlightedDate, setHighlightedDate] = useState<string | null>(null);
  const [tableStageFilter, setTableStageFilter] = useState<string>('all');
  const [tableSectionFilter, setTableSectionFilter] = useState<string>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Smart Rescheduler, Interview Drill, Command Palette & Focus Timer state
  const [smartPlanOpen, setSmartPlanOpen] = useState(false);
  const [applyingSmartPlan, setApplyingSmartPlan] = useState(false);
  const [lastPlanUndo, setLastPlanUndo] = useState<{
    changedCount: number;
    previousDates: Record<string, string>;
    label: string;
  } | null>(null);
  const [drillModalOpen, setDrillModalOpen] = useState(false);
  const [drillInitialCategory, setDrillInitialCategory] = useState<'Все' | DrillCategory>('Все');
  const [drillProgress, setDrillProgress] = useState<DrillProgressMap>(() => readDrillProgress());
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [focusMinutesByDay, setFocusMinutesByDay] = useState<Record<string, number>>(() =>
    readFocusMinutesMap()
  );
  const [focusTimer, setFocusTimer] = useState<{
    taskId: string | null;
    remainingSec: number;
    totalSec: number;
    running: boolean;
  }>({
    taskId: null,
    remainingSec: 0,
    totalSec: 0,
    running: false,
  });

  // Custom task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalMode, setTaskModalMode] = useState<'create' | 'edit'>('create');
  const [editingCustomTaskId, setEditingCustomTaskId] = useState<string | null>(null);
  const [taskModalInitial, setTaskModalInitial] = useState<CustomTaskFormValues>({
    title: '',
    branch: 'Общая база',
    minutes: 45,
    isoDate: getTodayIsoLocal(),
    stage: ROADMAP_STAGES[0],
    section: ROADMAP_SECTIONS[1],
    difficulty: 'Medium',
    roadmapNote: '',
    materialUrl: '',
  });

  // Theme state (Obsidian Silicon Studio dark default, with Warm Stone light toggle)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_THEME_KEY);
      if (saved === 'light') return false;
      return true;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.content = darkMode ? '#070D11' : '#F3F7F8';
    }
    try {
      localStorage.setItem(LOCAL_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage write failure
    }
  }, [darkMode]);

  // Global Ctrl+K / Cmd+K Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Deep Work Focus Timer tick
  useEffect(() => {
    if (!focusTimer.running || !focusTimer.taskId) return;
    const id = window.setInterval(() => {
      setFocusTimer((prev) => {
        if (!prev.running || !prev.taskId) return prev;
        if (prev.remainingSec <= 1) {
          const completedMin = Math.max(1, Math.round(prev.totalSec / 60));
          const dayKey = getTodayIsoLocal();
          setFocusMinutesByDay((log) => {
            const updated = { ...log, [dayKey]: (log[dayKey] ?? 0) + completedMin };
            try {
              localStorage.setItem(LOCAL_FOCUS_LOG_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
            return updated;
          });
          return { taskId: null, remainingSec: 0, totalSec: 0, running: false };
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusTimer.running, focusTimer.taskId]);

  if (cloudError) {
    throw cloudError;
  }

  // Load CSV curriculum
  useEffect(() => {
    let active = true;
    setCsvLoading(true);
    fetch(ROADMAP_CSV_PATH)
      .then((res) => {
        if (!res.ok) throw new Error(`Не удалось загрузить CSV (${res.status})`);
        return res.text();
      })
      .then((text) => {
        if (!active) return;
        setBaseTasks(parseRoadmapCsv(text));
        setCsvError(null);
      })
      .catch((err) => {
        if (!active) return;
        setCsvError(err instanceof Error ? err.message : 'Ошибка чтения CSV');
      })
      .finally(() => {
        if (active) setCsvLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCloudException = useCallback((err: unknown): boolean => {
    if (isOfflineFirestoreError(err)) {
      setCloudOffline(true);
      setOfflineBannerDismissed(false);
      return true;
    }
    setCloudError(err instanceof Error ? err : new Error(String(err)));
    return false;
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudOverrides({});
        setCloudCustomTasks([]);
        setCloudSkillRatings({ ...DEFAULT_SKILL_RATINGS });
        setCloudSkillIds(new Set());
        setCloudLevelSnapshots([]);
        setCloudHydrated(false);
        setCloudLevelHydrated(false);
        setCloudOffline(false);
        setOfflineBannerDismissed(false);
      }
    });
    return unsub;
  }, []);

  // Subscribe to Firestore profile, taskStates, and customTasks with offline resilience
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    let statesReady = false;
    let customReady = false;

    const checkReady = () => {
      if (statesReady && customReady && !cancelled) {
        setCloudHydrated(true);
      }
    };

    void testConnection().then((connected) => {
      if (cancelled) return;
      if (!connected) {
        setCloudOffline(true);
      } else {
        setCloudOffline(false);
      }
    });

    const unsubProfile = subscribeUserProfile(
      uid,
      readLocalPrefs(),
      (loadedPrefs, meta) => {
        if (cancelled) return;
        setPrefs(loadedPrefs);
        if (!meta.fromCache) {
          setCloudOffline(false);
        }
      },
      (err) => {
        if (!cancelled) handleCloudException(err);
      }
    );

    const unsubStates = subscribeTaskStates(
      uid,
      (map, meta) => {
        if (cancelled) return;
        const hasRecords = Object.keys(map).length > 0;
        if (!meta.fromCache) {
          setCloudOffline(false);
          setCloudOverrides(map);
          statesReady = true;
          checkReady();
        } else if (hasRecords) {
          setCloudOverrides(map);
          statesReady = true;
          checkReady();
        }
      },
      (err) => {
        if (!cancelled) handleCloudException(err);
      }
    );

    const unsubCustom = subscribeCustomTasks(
      uid,
      (list, meta) => {
        if (cancelled) return;
        const hasRecords = list.length > 0;
        if (!meta.fromCache) {
          setCloudOffline(false);
          setCloudCustomTasks(list);
          customReady = true;
          checkReady();
        } else if (hasRecords) {
          setCloudCustomTasks(list);
          customReady = true;
          checkReady();
        }
      },
      (err) => {
        if (!cancelled) handleCloudException(err);
      }
    );

    let skillsReady = false;
    let snapshotsReady = false;
    const checkLevelReady = () => {
      if (skillsReady && snapshotsReady && !cancelled) {
        setCloudLevelHydrated(true);
      }
    };

    const unsubSkills = subscribeSkillRatings(
      uid,
      (payload, meta) => {
        if (cancelled) return;
        const hasRecords = payload.existingIds.size > 0;
        if (!meta.fromCache) {
          setCloudOffline(false);
          setCloudSkillRatings(payload.ratings);
          setCloudSkillIds(payload.existingIds);
          skillsReady = true;
          checkLevelReady();
        } else if (hasRecords) {
          setCloudSkillRatings(payload.ratings);
          setCloudSkillIds(payload.existingIds);
          skillsReady = true;
          checkLevelReady();
        }
      },
      (err) => {
        if (!cancelled) handleCloudException(err);
      }
    );

    const unsubSnapshots = subscribeLevelSnapshots(
      uid,
      (list, meta) => {
        if (cancelled) return;
        const hasRecords = list.length > 0;
        if (!meta.fromCache) {
          setCloudOffline(false);
          setCloudLevelSnapshots(list);
          snapshotsReady = true;
          checkLevelReady();
        } else if (hasRecords) {
          setCloudLevelSnapshots(list);
          snapshotsReady = true;
          checkLevelReady();
        }
      },
      (err) => {
        if (!cancelled) handleCloudException(err);
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubStates();
      unsubCustom();
      unsubSkills();
      unsubSnapshots();
    };
  }, [authReady, uid, handleCloudException]);

  const handleRetryCloudConnection = useCallback(async () => {
    setRetryingCloud(true);
    try {
      const connected = await testConnection();
      if (connected) {
        setCloudOffline(false);
      } else {
        setCloudOffline(true);
      }
    } finally {
      setRetryingCloud(false);
    }
  }, []);

  const activeOverrides = user && cloudHydrated ? cloudOverrides : localOverrides;
  const activeCustomTasks = user && cloudHydrated ? cloudCustomTasks : localCustomTasks;
  const activeSkillRatings =
    user && cloudLevelHydrated ? cloudSkillRatings : localSkillState.ratings;
  const isCalibrated =
    user && cloudLevelHydrated ? cloudSkillIds.size > 0 : localSkillState.calibrated;
  const activeLevelSnapshots =
    user && cloudLevelHydrated ? cloudLevelSnapshots : localLevelSnapshots;

  const unsyncedLocalCount =
    user && cloudHydrated
      ? Object.keys(localOverrides).length +
        localCustomTasks.length +
        (localSkillState.calibrated ? 1 : 0) +
        localLevelSnapshots.length
      : 0;

  const allMergedTasks = useMemo(
    () => mergeTasksWithOverridesAndCustom(baseTasks, activeOverrides, activeCustomTasks),
    [baseTasks, activeOverrides, activeCustomTasks]
  );

  const visibleTasks = useMemo(
    () =>
      allMergedTasks.filter((t) =>
        matchesTrackFilter(t, prefs.selectedTrack, prefs.includeReserve)
      ),
    [allMergedTasks, prefs.selectedTrack, prefs.includeReserve]
  );

  const todayIso = useMemo(() => getTodayIsoLocal(), []);
  const summary = useMemo(
    () => computeSummary(visibleTasks, todayIso, prefs.dailyTargetMinutes),
    [visibleTasks, todayIso, prefs.dailyTargetMinutes]
  );
  const stageStats = useMemo(() => computeStageStats(visibleTasks), [visibleTasks]);
  const weekStats = useMemo(() => computeWeekStats(visibleTasks), [visibleTasks]);
  const paceData = useMemo(
    () => computePaceSeries(visibleTasks, todayIso),
    [visibleTasks, todayIso]
  );
  const heatmapData = useMemo(
    () => computeHeatmapGrid(visibleTasks, todayIso),
    [visibleTasks, todayIso]
  );
  const activeFocusWeekName = useMemo(
    () => findActiveFocusWeek(weekStats, todayIso),
    [weekStats, todayIso]
  );
  const activeFocusWeek = useMemo(
    () => weekStats.find((w) => w.week === activeFocusWeekName) ?? weekStats[0],
    [weekStats, activeFocusWeekName]
  );
  const focusQueue = useMemo(
    () => getNextFocusTasks(visibleTasks, todayIso),
    [visibleTasks, todayIso]
  );
  const levelProfile = useMemo(
    () =>
      computeEngineeringLevelProfile(
        visibleTasks,
        activeSkillRatings,
        prefs.selectedTrack,
        todayIso
      ),
    [visibleTasks, activeSkillRatings, prefs.selectedTrack, todayIso]
  );
  const boostStatuses = useMemo(
    () => computeBoostPackStatuses(allMergedTasks),
    [allMergedTasks]
  );
  const honestAudit = useMemo(
    () =>
      computeHonestReadinessAudit(
        visibleTasks,
        allMergedTasks,
        levelProfile,
        boostStatuses,
        careerTracking,
        todayIso
      ),
    [visibleTasks, allMergedTasks, levelProfile, boostStatuses, careerTracking, todayIso]
  );

  const skillDiagnostics = useMemo(
    () => computeSkillInterviewDiagnostics(levelProfile, visibleTasks, drillProgress, todayIso),
    [levelProfile, visibleTasks, drillProgress, todayIso]
  );

  const topicDiagnostics = useMemo(
    () => computeTopicDeepDiagnostics(visibleTasks, levelProfile, drillProgress, todayIso),
    [visibleTasks, levelProfile, drillProgress, todayIso]
  );

  const handleUpdateDrillProgress = useCallback((next: DrillProgressMap) => {
    setDrillProgress(next);
    saveDrillProgress(next);
  }, []);

  const handleOpenDrill = useCallback((cat: 'Все' | DrillCategory = 'Все') => {
    setDrillInitialCategory(cat);
    setDrillModalOpen(true);
  }, []);

  const handleUpdateCareerTracking = useCallback((next: CareerTrackingStore) => {
    setCareerTracking(next);
    saveCareerTrackingStore(next);
  }, []);

  const rescheduledCount = useMemo(
    () => allMergedTasks.filter((t) => !t.isCustom && t.isRescheduled).length,
    [allMergedTasks]
  );

  const todayFocusMinutes = focusMinutesByDay[todayIso] ?? 0;

  const focusTimerTask = useMemo(
    () =>
      focusTimer.taskId
        ? allMergedTasks.find((t) => t.id === focusTimer.taskId) ?? null
        : null,
    [allMergedTasks, focusTimer.taskId]
  );

  const handleStartFocusTimer = useCallback((task: MergedRoadmapTask, minutes: number) => {
    const sec = Math.max(60, Math.round(minutes) * 60);
    setFocusTimer({
      taskId: task.id,
      remainingSec: sec,
      totalSec: sec,
      running: true,
    });
  }, []);

  const handleToggleFocusPause = useCallback(() => {
    setFocusTimer((prev) => ({ ...prev, running: !prev.running }));
  }, []);

  const handleStopFocusTimer = useCallback(
    (logElapsed: boolean) => {
      if (logElapsed && focusTimer.totalSec > 0) {
        const elapsedMin = Math.floor((focusTimer.totalSec - focusTimer.remainingSec) / 60);
        if (elapsedMin > 0) {
          setFocusMinutesByDay((log) => {
            const updated = { ...log, [todayIso]: (log[todayIso] ?? 0) + elapsedMin };
            try {
              localStorage.setItem(LOCAL_FOCUS_LOG_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
            return updated;
          });
        }
      }
      setFocusTimer({ taskId: null, remainingSec: 0, totalSec: 0, running: false });
    },
    [focusTimer.totalSec, focusTimer.remainingSec, todayIso]
  );

  useEffect(() => {
    if (weekStats.length > 0 && !weekStats.some((w) => w.week === selectedWeekName)) {
      setSelectedWeekName(activeFocusWeekName);
    }
  }, [weekStats, selectedWeekName, activeFocusWeekName]);

  const selectedTask = useMemo(
    () => (selectedTaskId ? allMergedTasks.find((t) => t.id === selectedTaskId) ?? null : null),
    [allMergedTasks, selectedTaskId]
  );

  // Persist Preferences
  const persistPrefs = useCallback(
    async (next: UserPreferences) => {
      setPrefs(next);
      try {
        localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      if (user && cloudHydrated) {
        try {
          await updateUserProfile(user.uid, next);
        } catch (err) {
          handleCloudException(err);
        }
      }
    },
    [user, cloudHydrated, handleCloudException]
  );

  const handleChangeTrack = useCallback(
    (track: TrackPreference) => {
      void persistPrefs({ ...prefs, selectedTrack: track });
    },
    [prefs, persistPrefs]
  );

  const handleToggleReserve = useCallback(() => {
    void persistPrefs({ ...prefs, includeReserve: !prefs.includeReserve });
  }, [prefs, persistPrefs]);

  // Persist Task State (supports both CSV base tasks & user custom tasks)
  const handleSaveTaskState = useCallback(
    async (
      task: MergedRoadmapTask,
      next: {
        done: boolean;
        review: boolean;
        personalNote: string;
        checklist: AcceptanceChecklist;
        customDueDate: string;
      }
    ) => {
      if (task.isCustom) {
        const nextIsoDate = next.customDueDate;
        if (user && cloudHydrated) {
          setSaving(true);
          setCloudCustomTasks((prev) =>
            prev.map((ct) =>
              ct.id === task.id
                ? {
                    ...ct,
                    done: next.done,
                    review: next.review,
                    personalNote: next.personalNote,
                    checklist: next.checklist,
                    isoDate: nextIsoDate,
                  }
                : ct
            )
          );
          try {
            await updateCustomTaskProgressInCloud(user.uid, task.id, {
              done: next.done,
              review: next.review,
              personalNote: next.personalNote,
              checklist: next.checklist,
              isoDate: nextIsoDate,
            });
          } catch (err) {
            handleCloudException(err);
          } finally {
            setSaving(false);
          }
        } else {
          setLocalCustomTasks((prev) => {
            const updated = prev.map((ct) =>
              ct.id === task.id
                ? {
                    ...ct,
                    done: next.done,
                    review: next.review,
                    personalNote: next.personalNote,
                    checklist: next.checklist,
                    isoDate: nextIsoDate,
                    updatedAtMs: Date.now(),
                  }
                : ct
            );
            try {
              localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
            return updated;
          });
        }
        return;
      }

      const nextOverride: TaskOverride = {
        done: next.done,
        review: next.review,
        personalNote: next.personalNote,
        checklist: next.checklist,
        customDueDate: next.customDueDate,
        updatedAtMs: Date.now(),
      };

      if (user && cloudHydrated) {
        setSaving(true);
        const existsInCloud = Boolean(cloudOverrides[task.id]);
        setCloudOverrides((prev) => ({ ...prev, [task.id]: nextOverride }));
        try {
          await saveTaskState(user.uid, task.id, nextOverride, existsInCloud);
        } catch (err) {
          if (handleCloudException(err)) {
            setLocalOverrides((prev) => {
              const updated = { ...prev, [task.id]: nextOverride };
              try {
                localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(updated));
              } catch {
                // Ignore
              }
              return updated;
            });
          }
        } finally {
          setSaving(false);
        }
      } else {
        setLocalOverrides((prev) => {
          const updated = { ...prev, [task.id]: nextOverride };
          try {
            localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(updated));
          } catch {
            // Ignore
          }
          return updated;
        });
      }
    },
    [user, cloudHydrated, cloudOverrides, handleCloudException]
  );

  const handleToggleDone = useCallback(
    (task: MergedRoadmapTask) => {
      void handleSaveTaskState(task, {
        done: !task.done,
        review: task.review,
        personalNote: task.personalNote,
        checklist: task.checklist,
        customDueDate: task.isCustom ? task.effectiveIsoDate ?? '' : task.customDueDate,
      });
    },
    [handleSaveTaskState]
  );

  const handleToggleReview = useCallback(
    (task: MergedRoadmapTask) => {
      void handleSaveTaskState(task, {
        done: task.done,
        review: !task.review,
        personalNote: task.personalNote,
        checklist: task.checklist,
        customDueDate: task.isCustom ? task.effectiveIsoDate ?? '' : task.customDueDate,
      });
    },
    [handleSaveTaskState]
  );

  const handleResetOverride = useCallback(
    async (task: MergedRoadmapTask) => {
      if (user && cloudHydrated) {
        setSaving(true);
        try {
          await deleteTaskStateOverride(user.uid, task.id);
        } catch (err) {
          handleCloudException(err);
        } finally {
          setSaving(false);
        }
      } else {
        setLocalOverrides((prev) => {
          const updated = { ...prev };
          delete updated[task.id];
          try {
            localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(updated));
          } catch {
            // Ignore
          }
          return updated;
        });
      }
    },
    [user, cloudHydrated, handleCloudException]
  );

  // Open Create Custom Task modal
  const handleOpenNewTaskModal = useCallback(
    (presetDate?: string) => {
      const defaultBranch =
        prefs.selectedTrack === 'cpu'
          ? 'Ветка А: CPU (RISC-V)'
          : prefs.selectedTrack === 'asic'
            ? 'Ветка Б: ASIC (GDSII)'
            : 'Общая база';

      setTaskModalMode('create');
      setEditingCustomTaskId(null);
      setTaskModalInitial({
        title: '',
        branch: defaultBranch,
        minutes: 45,
        isoDate: presetDate ?? todayIso,
        stage: ROADMAP_STAGES[0],
        section: ROADMAP_SECTIONS[1],
        difficulty: 'Medium',
        roadmapNote: '',
        materialUrl: '',
      });
      setTaskModalOpen(true);
    },
    [prefs.selectedTrack, todayIso]
  );

  // Open Edit Custom Task modal
  const handleOpenEditCustomTask = useCallback((task: MergedRoadmapTask) => {
    setTaskModalMode('edit');
    setEditingCustomTaskId(task.id);
    setTaskModalInitial({
      title: task.title,
      branch: task.branch,
      minutes: task.minutes,
      isoDate: task.effectiveIsoDate ?? '',
      stage: task.stage,
      section: task.section,
      difficulty: task.difficulty,
      roadmapNote: task.roadmapNote,
      materialUrl: task.materialUrl,
    });
    setTaskModalOpen(true);
  }, []);

  // Submit Create or Edit Custom Task
  const handleSubmitCustomTask = useCallback(
    async (values: CustomTaskFormValues) => {
      if (taskModalMode === 'create') {
        const newRecord: CustomTaskRecord = {
          id: makeCustomTaskId(),
          ...values,
          done: false,
          review: false,
          personalNote: '',
          checklist: { ...DEFAULT_CHECKLIST },
          updatedAtMs: Date.now(),
        };

        if (user && cloudHydrated) {
          setSaving(true);
          try {
            await createCustomTaskInCloud(user.uid, newRecord);
            setTaskModalOpen(false);
          } catch (err) {
            if (handleCloudException(err)) {
              setLocalCustomTasks((prev) => {
                const updated = [...prev, newRecord];
                try {
                  localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
                } catch {
                  // Ignore
                }
                return updated;
              });
              setTaskModalOpen(false);
            }
          } finally {
            setSaving(false);
          }
        } else {
          setLocalCustomTasks((prev) => {
            const updated = [...prev, newRecord];
            try {
              localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
            return updated;
          });
          setTaskModalOpen(false);
        }
      } else if (editingCustomTaskId) {
        if (user && cloudHydrated) {
          setSaving(true);
          try {
            await updateCustomTaskMetadataInCloud(user.uid, editingCustomTaskId, values);
            setTaskModalOpen(false);
          } catch (err) {
            handleCloudException(err);
          } finally {
            setSaving(false);
          }
        } else {
          setLocalCustomTasks((prev) => {
            const updated = prev.map((ct) =>
              ct.id === editingCustomTaskId
                ? { ...ct, ...values, updatedAtMs: Date.now() }
                : ct
            );
            try {
              localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
            return updated;
          });
          setTaskModalOpen(false);
        }
      }
    },
    [taskModalMode, editingCustomTaskId, user, cloudHydrated, handleCloudException]
  );

  // Delete Custom Task
  const handleDeleteCustomTask = useCallback(
    async (task: MergedRoadmapTask) => {
      if (user && cloudHydrated) {
        setSaving(true);
        try {
          await deleteCustomTaskInCloud(user.uid, task.id);
          setSelectedTaskId(null);
        } catch (err) {
          handleCloudException(err);
        } finally {
          setSaving(false);
        }
      } else {
        setLocalCustomTasks((prev) => {
          const updated = prev.filter((ct) => ct.id !== task.id);
          try {
            localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
          } catch {
            // Ignore
          }
          return updated;
        });
        setSelectedTaskId(null);
      }
    },
    [user, cloudHydrated, handleCloudException]
  );

  // Persist single competency self-assessment (0-5)
  const handleUpdateSkillRating = useCallback(
    async (skillId: CompetencyId, level: number) => {
      const cleanLevel = sanitizeSkillLevel(level);
      if (user && cloudLevelHydrated) {
        setSavingLevel(true);
        const existsInCloud = cloudSkillIds.has(skillId);
        setCloudSkillRatings((prev) => ({ ...prev, [skillId]: cleanLevel }));
        setCloudSkillIds((prev) => {
          const next = new Set(prev);
          next.add(skillId);
          return next;
        });
        try {
          await saveSkillRatingInCloud(user.uid, skillId, cleanLevel, existsInCloud);
        } catch (err) {
          if (handleCloudException(err)) {
            setLocalSkillState((prev) => {
              const updated = {
                ratings: { ...prev.ratings, [skillId]: cleanLevel },
                calibrated: true,
              };
              try {
                localStorage.setItem(LOCAL_SKILL_RATINGS_KEY, JSON.stringify(updated));
              } catch {
                // Ignore
              }
              return updated;
            });
          }
        } finally {
          setSavingLevel(false);
        }
      } else {
        setLocalSkillState((prev) => {
          const updated = {
            ratings: { ...prev.ratings, [skillId]: cleanLevel },
            calibrated: true,
          };
          try {
            localStorage.setItem(LOCAL_SKILL_RATINGS_KEY, JSON.stringify(updated));
          } catch {
            // Ignore
          }
          return updated;
        });
      }
    },
    [user, cloudLevelHydrated, cloudSkillIds, handleCloudException]
  );

  // Save a point-in-time level snapshot (manual or calibration)
  const persistLevelSnapshot = useCallback(
    async (
      profileOverride: ReturnType<typeof computeEngineeringLevelProfile>,
      source: LevelSnapshotSource
    ) => {
      const snapshotId = `snap_${todayIso}`;
      const record: LevelSnapshotRecord = {
        id: snapshotId,
        recordedDate: todayIso,
        overallLevel: profileOverride.overallLevel,
        autoLevel: profileOverride.autoOverallLevel,
        selfAvg: profileOverride.selfOverallAvg,
        completedTasks: profileOverride.completedTasksTotal,
        source,
        skillScores: profileOverride.skillScoresMap,
        updatedAtMs: Date.now(),
      };

      if (user && cloudLevelHydrated) {
        const existsInCloud = cloudLevelSnapshots.some((s) => s.id === snapshotId);
        setCloudLevelSnapshots((prev) => {
          const filtered = prev.filter((s) => s.id !== snapshotId);
          return [...filtered, record].sort((a, b) =>
            a.recordedDate.localeCompare(b.recordedDate)
          );
        });
        try {
          await saveLevelSnapshotInCloud(user.uid, record, existsInCloud);
        } catch (err) {
          if (handleCloudException(err)) {
            setLocalLevelSnapshots((prev) => {
              const filtered = prev.filter((s) => s.id !== snapshotId);
              const updated = [...filtered, record].sort((a, b) =>
                a.recordedDate.localeCompare(b.recordedDate)
              );
              try {
                localStorage.setItem(LOCAL_LEVEL_SNAPSHOTS_KEY, JSON.stringify(updated));
              } catch {
                // Ignore
              }
              return updated;
            });
          }
        }
      } else {
        setLocalLevelSnapshots((prev) => {
          const filtered = prev.filter((s) => s.id !== snapshotId);
          const updated = [...filtered, record].sort((a, b) =>
            a.recordedDate.localeCompare(b.recordedDate)
          );
          try {
            localStorage.setItem(LOCAL_LEVEL_SNAPSHOTS_KEY, JSON.stringify(updated));
          } catch {
            // Ignore
          }
          return updated;
        });
      }
    },
    [user, cloudLevelHydrated, cloudLevelSnapshots, todayIso, handleCloudException]
  );

  const handleSaveCalibration = useCallback(
    async (nextRatings: SkillRatingsMap) => {
      const normalized = normalizeSkillRatings(nextRatings);
      const nextProfile = computeEngineeringLevelProfile(
        visibleTasks,
        normalized,
        prefs.selectedTrack,
        todayIso
      );

      setSavingLevel(true);
      try {
        if (user && cloudLevelHydrated) {
          setCloudSkillRatings(normalized);
          setCloudSkillIds(new Set(Object.keys(normalized) as CompetencyId[]));
          try {
            await saveAllSkillRatingsInCloud(user.uid, normalized, cloudSkillIds);
          } catch (err) {
            if (handleCloudException(err)) {
              const updated = { ratings: normalized, calibrated: true };
              setLocalSkillState(updated);
              try {
                localStorage.setItem(LOCAL_SKILL_RATINGS_KEY, JSON.stringify(updated));
              } catch {
                // Ignore
              }
            }
          }
        } else {
          const updated = { ratings: normalized, calibrated: true };
          setLocalSkillState(updated);
          try {
            localStorage.setItem(LOCAL_SKILL_RATINGS_KEY, JSON.stringify(updated));
          } catch {
            // Ignore
          }
        }

        await persistLevelSnapshot(nextProfile, 'calibration');
        setCalibrationModalOpen(false);
      } finally {
        setSavingLevel(false);
      }
    },
    [
      visibleTasks,
      prefs.selectedTrack,
      todayIso,
      user,
      cloudLevelHydrated,
      cloudSkillIds,
      handleCloudException,
      persistLevelSnapshot,
    ]
  );

  const handleRecordLevelSnapshot = useCallback(async () => {
    setSavingLevel(true);
    try {
      await persistLevelSnapshot(levelProfile, 'manual');
    } finally {
      setSavingLevel(false);
    }
  }, [levelProfile, persistLevelSnapshot]);

  // One-click addition of market boost task packs (SDC/STA or Python/Tcl)
  const handleAddMarketBoostPack = useCallback(
    async (packId: MarketBoostPackId) => {
      const statuses = computeBoostPackStatuses(allMergedTasks);
      const target = statuses.find((s) => s.pack.id === packId);
      if (!target || target.missingBlueprints.length === 0) return;

      const records = buildBoostCustomTaskRecords(target.missingBlueprints, todayIso);
      setAddingBoostId(packId);
      try {
        if (user && cloudHydrated) {
          const failedForLocal: CustomTaskRecord[] = [];
          for (const rec of records) {
            try {
              await createCustomTaskInCloud(user.uid, rec);
            } catch (err) {
              if (handleCloudException(err)) {
                failedForLocal.push(rec);
              }
            }
          }
          if (failedForLocal.length > 0) {
            setLocalCustomTasks((prev) => {
              const existingIds = new Set(prev.map((x) => x.id));
              const merged = [
                ...prev,
                ...failedForLocal.filter((r) => !existingIds.has(r.id)),
              ];
              try {
                localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(merged));
              } catch {
                // Ignore
              }
              return merged;
            });
          }
        } else {
          setLocalCustomTasks((prev) => {
            const existingIds = new Set(prev.map((x) => x.id));
            const merged = [...prev, ...records.filter((r) => !existingIds.has(r.id))];
            try {
              localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(merged));
            } catch {
              // Ignore
            }
            return merged;
          });
        }
      } finally {
        setAddingBoostId(null);
      }
    },
    [allMergedTasks, todayIso, user, cloudHydrated, handleCloudException]
  );

  // Batch apply date mapping (used by Smart Rescheduler, Undo, and Reset to CSV)
  const applyDateMapBatch = useCallback(
    async (dateMap: Record<string, string>) => {
      const taskById = new Map(allMergedTasks.map((t) => [t.id, t]));
      const baseUpdates: { taskId: string; state: TaskOverride; existsInCloud: boolean }[] = [];
      const customUpdates: { taskId: string; isoDate: string }[] = [];

      for (const [taskId, targetIso] of Object.entries(dateMap)) {
        const task = taskById.get(taskId);
        if (!task) continue;
        if (task.isCustom) {
          customUpdates.push({ taskId, isoDate: targetIso });
        } else {
          const normalizedDue = targetIso === (task.isoDate ?? '') ? '' : targetIso;
          const nextState: TaskOverride = {
            done: task.done,
            review: task.review,
            personalNote: task.personalNote,
            checklist: task.checklist,
            customDueDate: normalizedDue,
            updatedAtMs: Date.now(),
          };
          baseUpdates.push({
            taskId,
            state: nextState,
            existsInCloud: Boolean(cloudOverrides[taskId]),
          });
        }
      }

      if (baseUpdates.length === 0 && customUpdates.length === 0) return;

      if (user && cloudHydrated) {
        if (baseUpdates.length > 0) {
          setCloudOverrides((prev) => {
            const next = { ...prev };
            for (const u of baseUpdates) next[u.taskId] = u.state;
            return next;
          });
        }
        if (customUpdates.length > 0) {
          const cMap = new Map(customUpdates.map((c) => [c.taskId, c.isoDate]));
          setCloudCustomTasks((prev) =>
            prev.map((ct) => (cMap.has(ct.id) ? { ...ct, isoDate: cMap.get(ct.id)! } : ct))
          );
        }
        try {
          await batchUpdateTaskDatesInCloud(user.uid, baseUpdates, customUpdates);
        } catch (err) {
          if (handleCloudException(err)) {
            if (baseUpdates.length > 0) {
              setLocalOverrides((prev) => {
                const next = { ...prev };
                for (const u of baseUpdates) next[u.taskId] = u.state;
                try {
                  localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(next));
                } catch {
                  // Ignore
                }
                return next;
              });
            }
            if (customUpdates.length > 0) {
              const cMap = new Map(customUpdates.map((c) => [c.taskId, c.isoDate]));
              setLocalCustomTasks((prev) => {
                const updated = prev.map((ct) =>
                  cMap.has(ct.id)
                    ? { ...ct, isoDate: cMap.get(ct.id)!, updatedAtMs: Date.now() }
                    : ct
                );
                try {
                  localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
                } catch {
                  // Ignore
                }
                return updated;
              });
            }
          }
        }
      } else {
        if (baseUpdates.length > 0) {
          setLocalOverrides((prev) => {
            const next = { ...prev };
            for (const u of baseUpdates) next[u.taskId] = u.state;
            try {
              localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(next));
            } catch {
              // Ignore
            }
            return next;
          });
        }
        if (customUpdates.length > 0) {
          const cMap = new Map(customUpdates.map((c) => [c.taskId, c.isoDate]));
          setLocalCustomTasks((prev) => {
            const updated = prev.map((ct) =>
              cMap.has(ct.id)
                ? { ...ct, isoDate: cMap.get(ct.id)!, updatedAtMs: Date.now() }
                : ct
            );
            try {
              localStorage.setItem(LOCAL_CUSTOM_TASKS_KEY, JSON.stringify(updated));
            } catch {
              // Ignore
            }
            return updated;
          });
        }
      }
    },
    [allMergedTasks, cloudOverrides, user, cloudHydrated, handleCloudException]
  );

  const handleApplySmartPlan = useCallback(
    async (plan: SmartReschedulePlan, nextDailyTargetMinutes: number) => {
      if (plan.changedCount === 0) return;
      setApplyingSmartPlan(true);
      try {
        await applyDateMapBatch(plan.changes);
        if (nextDailyTargetMinutes !== prefs.dailyTargetMinutes) {
          await persistPrefs({ ...prefs, dailyTargetMinutes: nextDailyTargetMinutes });
        }
        setLastPlanUndo({
          changedCount: plan.changedCount,
          previousDates: plan.previousDates,
          label: `План пересчитан (${plan.changedCount} задач)`,
        });
        setSmartPlanOpen(false);
      } finally {
        setApplyingSmartPlan(false);
      }
    },
    [applyDateMapBatch, prefs, persistPrefs]
  );

  const handleUndoLastSmartPlan = useCallback(async () => {
    if (!lastPlanUndo) return;
    setApplyingSmartPlan(true);
    try {
      await applyDateMapBatch(lastPlanUndo.previousDates);
      setLastPlanUndo(null);
    } finally {
      setApplyingSmartPlan(false);
    }
  }, [lastPlanUndo, applyDateMapBatch]);

  const handleResetAllDatesToCsv = useCallback(async () => {
    const resetMap: Record<string, string> = {};
    const prevMap: Record<string, string> = {};
    for (const t of allMergedTasks) {
      if (!t.isCustom && t.isRescheduled) {
        prevMap[t.id] = t.customDueDate;
        resetMap[t.id] = t.isoDate ?? '';
      }
    }
    const count = Object.keys(resetMap).length;
    if (count === 0) return;

    setApplyingSmartPlan(true);
    try {
      await applyDateMapBatch(resetMap);
      setLastPlanUndo({
        changedCount: count,
        previousDates: prevMap,
        label: `Сброшено переносов к CSV: ${count}`,
      });
      setSmartPlanOpen(false);
    } finally {
      setApplyingSmartPlan(false);
    }
  }, [allMergedTasks, applyDateMapBatch]);

  // One-click upload of local overrides + custom tasks + skill ratings + snapshots to Firestore
  const handleSyncLocalToCloud = useCallback(async () => {
    if (!user || !cloudHydrated || unsyncedLocalCount === 0) return;
    setSyncingLocal(true);
    try {
      const existingOverrideIds = new Set(Object.keys(cloudOverrides));
      const existingCustomIds = new Set(cloudCustomTasks.map((c) => c.id));
      const existingSnapshotIds = new Set(cloudLevelSnapshots.map((s) => s.id));
      await batchUploadLocalData(
        user.uid,
        localOverrides,
        existingOverrideIds,
        localCustomTasks,
        existingCustomIds,
        localSkillState.calibrated ? localSkillState.ratings : null,
        cloudSkillIds,
        localLevelSnapshots,
        existingSnapshotIds
      );
      setLocalOverrides({});
      setLocalCustomTasks([]);
      setLocalSkillState({ ratings: { ...DEFAULT_SKILL_RATINGS }, calibrated: false });
      setLocalLevelSnapshots([]);
      try {
        localStorage.removeItem(LOCAL_OVERRIDES_KEY);
        localStorage.removeItem(LOCAL_CUSTOM_TASKS_KEY);
        localStorage.removeItem(LOCAL_SKILL_RATINGS_KEY);
        localStorage.removeItem(LOCAL_LEVEL_SNAPSHOTS_KEY);
      } catch {
        // Ignore
      }
    } catch (err) {
      handleCloudException(err);
    } finally {
      setSyncingLocal(false);
    }
  }, [
    user,
    cloudHydrated,
    unsyncedLocalCount,
    cloudOverrides,
    cloudCustomTasks,
    cloudSkillIds,
    cloudLevelSnapshots,
    localOverrides,
    localCustomTasks,
    localSkillState,
    localLevelSnapshots,
    handleCloudException,
  ]);

  const handleSignIn = useCallback(async () => {
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthNotice('Не удалось завершить вход через Google. Попробуйте ещё раз.');
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const handleExportCsv = useCallback(() => {
    const csv = exportRoadmapToCsv(allMergedTasks);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `YADRO_RTL_Roadmap_${todayIso}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [allMergedTasks, todayIso]);

  const handleOpenWeek = useCallback((weekName: string, highlightIso?: string) => {
    setSelectedWeekName(weekName);
    setHighlightedDate(highlightIso ?? null);
    setActiveView('weeks');
    if (!highlightIso) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenStageInTable = useCallback((stage: string) => {
    setTableStageFilter(stage);
    setTableSectionFilter('all');
    setActiveView('tasks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenSectionInTable = useCallback((section: string) => {
    setTableSectionFilter(section);
    setTableStageFilter('all');
    setActiveView('tasks');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen flex studio-canvas text-[#0D1B1E] dark:text-[#EAF3F4]">
      <Sidebar
        activeView={activeView}
        onSelectView={(view) => {
          setActiveView(view);
          setHighlightedDate(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        selectedTrack={prefs.selectedTrack}
        onChangeTrack={handleChangeTrack}
        includeReserve={prefs.includeReserve}
        onToggleReserve={handleToggleReserve}
        reviewCount={summary.reviewCount}
        completedCount={summary.completedTasks}
        totalCount={summary.totalTasks}
        overallLevel={levelProfile.overallLevel}
        honestScore={honestAudit.overallHonestScore}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        user={user}
        authReady={authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onExportCsv={handleExportCsv}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar: Pixel-aligned h-16 with Breadcrumb on left and balanced h-9 action cluster on right */}
        <header className="h-16 sticky top-0 z-30 bg-[#F3F7F8]/84 dark:bg-[#070D11]/84 backdrop-blur-md border-b border-[#DCE7E9]/90 dark:border-[#99F6E4]/[0.07] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть навигацию"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Навигационная цепочка" className="flex items-center gap-2 text-xs sm:text-[13px] min-w-0">
              <span className="font-mono text-slate-400 dark:text-[#5E7C81] whitespace-nowrap hidden sm:inline">
                YADRO RTL
              </span>
              <span className="text-slate-300 dark:text-[#21363D] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-bold text-[14px] text-slate-900 dark:text-white truncate">
                {getViewBreadcrumbLabel(activeView, selectedWeekName)}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="topbar" />

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              title="Быстрый поиск и команды (Ctrl+K)"
              className="h-9 inline-flex items-center gap-2 px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-[#98B4B7] border border-[#DCE7E9] dark:border-[#99F6E4]/[0.09] bg-white dark:bg-[#0E181E] hover:border-[#14B8A6]/50 dark:hover:border-[#2DD4BF]/35 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-[#5E7C81]" />
              <span className="hidden md:inline">Поиск</span>
              <span className="hidden sm:inline font-mono text-[10px] text-slate-400 dark:text-[#5E7C81]">⌘K</span>
            </button>

            {/* Quick Light / Dark Theme Icon Toggle (pairs with full switch in Sidebar) */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
              title={darkMode ? 'Светлая тема' : 'Тёмная тема'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl text-slate-700 dark:text-[#CCFBF1] border border-[#DCE7E9] dark:border-[#99F6E4]/[0.09] bg-white dark:bg-[#0E181E] hover:border-[#14B8A6]/60 dark:hover:border-[#2DD4BF]/45 transition-colors shrink-0"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#5EEAD4]" />
              ) : (
                <Moon className="w-4 h-4 text-[#0F766E]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleOpenNewTaskModal(todayIso)}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] shadow-[0_2px_10px_rgba(13,148,136,0.24)] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Новая задача
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-8 py-7 sm:py-9 space-y-8">
          {lastPlanUndo && (
            <div className="bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900 rounded-xl px-4 py-3 text-xs text-emerald-950 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3">
              <span>{lastPlanUndo.label}. Можно мгновенно вернуть прежнее расписание.</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={applyingSmartPlan}
                  onClick={() => void handleUndoLastSmartPlan()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-emerald-950 dark:text-emerald-100 bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/60 dark:hover:bg-emerald-900 disabled:opacity-50 whitespace-nowrap"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Отменить пересчёт
                </button>
                <button
                  type="button"
                  onClick={() => setLastPlanUndo(null)}
                  className="px-2 py-1 font-medium underline"
                >
                  Скрыть
                </button>
              </div>
            </div>
          )}
          {user && cloudOffline && !offlineBannerDismissed && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <WifiOff className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-700 dark:text-amber-400" />
                <span>
                  Облако Firestore временно недоступно — приложение работает в офлайн-режиме. Все
                  изменения сохраняются локально в браузере и синхронизируются при восстановлении
                  связи.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={retryingCloud}
                  onClick={() => void handleRetryCloudConnection()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-amber-950 dark:text-amber-100 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 dark:hover:bg-amber-900 disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retryingCloud ? 'animate-spin' : ''}`} />
                  {retryingCloud ? 'Проверяем...' : 'Проверить связь'}
                </button>
                <button
                  type="button"
                  onClick={() => setOfflineBannerDismissed(true)}
                  className="px-2 py-1.5 font-medium underline whitespace-nowrap"
                >
                  Скрыть
                </button>
              </div>
            </div>
          )}

          {authNotice && (
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
              <span>{authNotice}</span>
              <button
                type="button"
                onClick={() => setAuthNotice(null)}
                className="font-medium underline whitespace-nowrap"
              >
                Скрыть
              </button>
            </div>
          )}

          {unsyncedLocalCount > 0 && (
            <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <span className="text-blue-950 dark:text-blue-200">
                В браузере сохранены локальные изменения (
                <strong className="font-mono tabular-nums">{unsyncedLocalCount}</strong> записей).
                Перенести их в облако Firestore?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={syncingLocal}
                  onClick={() => void handleSyncLocalToCloud()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {syncingLocal ? 'Переносим...' : 'Перенести в облако'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLocalOverrides({});
                    setLocalCustomTasks([]);
                    setLocalSkillState({ ratings: { ...DEFAULT_SKILL_RATINGS }, calibrated: false });
                    setLocalLevelSnapshots([]);
                    try {
                      localStorage.removeItem(LOCAL_OVERRIDES_KEY);
                      localStorage.removeItem(LOCAL_CUSTOM_TASKS_KEY);
                      localStorage.removeItem(LOCAL_SKILL_RATINGS_KEY);
                      localStorage.removeItem(LOCAL_LEVEL_SNAPSHOTS_KEY);
                    } catch {
                      // Ignore
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap"
                >
                  Отбросить
                </button>
              </div>
            </div>
          )}

          {csvLoading ? (
            <div className="space-y-4">
              <div className="h-44 surface-card animate-pulse" />
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-6 h-72 surface-card animate-pulse" />
                <div className="xl:col-span-6 h-72 surface-card animate-pulse" />
              </div>
            </div>
          ) : csvError ? (
            <div className="surface-card border-red-200 dark:border-red-900 p-6 space-y-2">
              <h2 className="text-base font-semibold text-red-700 dark:text-red-400">
                Не удалось загрузить данные программы
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{csvError}</p>
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  summary={summary}
                  stageStats={stageStats}
                  activeWeek={activeFocusWeek}
                  focusQueue={focusQueue}
                  paceData={paceData}
                  heatmapData={heatmapData}
                  todayIso={todayIso}
                  selectedTrack={prefs.selectedTrack}
                  dailyTargetMinutes={prefs.dailyTargetMinutes}
                  levelProfile={levelProfile}
                  honestAudit={honestAudit}
                  isCalibrated={isCalibrated}
                  onToggleDone={handleToggleDone}
                  onToggleReview={handleToggleReview}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onOpenWeek={handleOpenWeek}
                  onOpenStageInTable={handleOpenStageInTable}
                  onNavigateView={(v) => setActiveView(v)}
                  onOpenNewTaskModal={handleOpenNewTaskModal}
                  onOpenCalibration={() => setCalibrationModalOpen(true)}
                  onOpenSmartReschedule={() => setSmartPlanOpen(true)}
                  onOpenInterviewDrill={() => handleOpenDrill('Все')}
                  todayFocusMinutes={todayFocusMinutes}
                />
              )}

              {activeView === 'weeks' && (
                <WeeksView
                  weeks={weekStats}
                  selectedWeekName={selectedWeekName}
                  highlightedDate={highlightedDate}
                  todayIso={todayIso}
                  dailyTargetMinutes={prefs.dailyTargetMinutes}
                  selectedTrack={prefs.selectedTrack}
                  onSelectWeek={(w) => {
                    setSelectedWeekName(w);
                    setHighlightedDate(null);
                  }}
                  onChangeTrack={handleChangeTrack}
                  onToggleDone={handleToggleDone}
                  onToggleReview={handleToggleReview}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onOpenNewTaskModal={handleOpenNewTaskModal}
                />
              )}

              {activeView === 'tasks' && (
                <TasksTableView
                  tasks={visibleTasks}
                  todayIso={todayIso}
                  initialStageFilter={tableStageFilter}
                  initialSectionFilter={tableSectionFilter}
                  onClearExternalFilters={() => {
                    setTableStageFilter('all');
                    setTableSectionFilter('all');
                  }}
                  onToggleDone={handleToggleDone}
                  onToggleReview={handleToggleReview}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onOpenNewTaskModal={() => handleOpenNewTaskModal(todayIso)}
                />
              )}

              {activeView === 'review' && (
                <ReviewQueueView
                  tasks={visibleTasks}
                  onToggleDone={handleToggleDone}
                  onToggleReview={handleToggleReview}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onGoToAllTasks={() => setActiveView('tasks')}
                />
              )}

              {activeView === 'skills' && (
                <SkillsMatrixView
                  allTasks={allMergedTasks}
                  levelProfile={levelProfile}
                  skillDiagnostics={skillDiagnostics}
                  topicDiagnostics={topicDiagnostics}
                  levelSnapshots={activeLevelSnapshots}
                  isCalibrated={isCalibrated}
                  todayIso={todayIso}
                  selectedTrack={prefs.selectedTrack}
                  savingLevel={savingLevel}
                  addingBoostId={addingBoostId}
                  onChangeTrack={handleChangeTrack}
                  onOpenSectionInTable={handleOpenSectionInTable}
                  onSelectTask={(t) => setSelectedTaskId(t.id)}
                  onOpenCalibration={() => setCalibrationModalOpen(true)}
                  onUpdateSkillRating={(sid, lvl) => void handleUpdateSkillRating(sid, lvl)}
                  onApplySimulatedRatings={(ratings) => void handleSaveCalibration(ratings)}
                  onRecordSnapshot={() => void handleRecordLevelSnapshot()}
                  onAddBoostPack={(packId) => void handleAddMarketBoostPack(packId)}
                  onOpenMarketView={() => {
                    setActiveView('market');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenDrillForCategory={(cat) => handleOpenDrill(cat)}
                />
              )}

              {activeView === 'market' && (
                <MarketAndTrackingView
                  visibleTasks={visibleTasks}
                  allTasks={allMergedTasks}
                  levelProfile={levelProfile}
                  boostStatuses={boostStatuses}
                  tracking={careerTracking}
                  todayIso={todayIso}
                  addingBoostId={addingBoostId}
                  onUpdateTracking={handleUpdateCareerTracking}
                  onAddBoostPack={(packId) => void handleAddMarketBoostPack(packId)}
                  onNavigateView={(v) => {
                    setActiveView(v);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenInterviewDrill={() => handleOpenDrill('Все')}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Floating Docked Focus Timer (when active and drawer is closed or viewing another task) */}
      {focusTimer.taskId && focusTimerTask && selectedTaskId !== focusTimer.taskId && (
        <div className="fixed bottom-5 right-5 z-40 surface-card px-4 py-3 flex items-center gap-3 max-w-sm shadow-2xl">
          <Timer className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <button
            type="button"
            onClick={() => setSelectedTaskId(focusTimerTask.id)}
            className="text-left min-w-0 flex-1"
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {focusTimerTask.code ? `${focusTimerTask.code} ` : ''}
              {focusTimerTask.cleanTitle}
            </p>
            <p className="font-mono tabular-nums text-xs text-blue-700 dark:text-blue-400 font-bold">
              {String(Math.floor(focusTimer.remainingSec / 60)).padStart(2, '0')}:
              {String(focusTimer.remainingSec % 60).padStart(2, '0')}
              <span className="font-sans font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                {focusTimer.running ? 'в работе' : 'пауза'}
              </span>
            </p>
          </button>
          <button
            type="button"
            onClick={handleToggleFocusPause}
            aria-label={focusTimer.running ? 'Пауза' : 'Продолжить'}
            className="p-1.5 rounded-lg bg-blue-700 text-white hover:bg-blue-800 shrink-0"
          >
            {focusTimer.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => handleStopFocusTimer(true)}
            aria-label="Завершить фокус-сессию"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Task Detail Slide-Over Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        todayIso={todayIso}
        hasOverride={
          selectedTask ? !selectedTask.isCustom && Boolean(activeOverrides[selectedTask.id]) : false
        }
        saving={saving}
        onClose={() => setSelectedTaskId(null)}
        onSaveTaskState={handleSaveTaskState}
        onResetOverride={handleResetOverride}
        onEditCustomTask={handleOpenEditCustomTask}
        onDeleteCustomTask={handleDeleteCustomTask}
        focusTimer={focusTimer}
        onStartFocusTimer={handleStartFocusTimer}
        onToggleFocusPause={handleToggleFocusPause}
        onStopFocusTimer={handleStopFocusTimer}
      />

      {/* Custom Task Create / Edit Modal */}
      <CustomTaskModal
        open={taskModalOpen}
        mode={taskModalMode}
        initialValues={taskModalInitial}
        saving={saving}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleSubmitCustomTask}
      />

      {/* Quick Baseline Calibration Modal */}
      <CalibrationModal
        open={calibrationModalOpen}
        initialRatings={activeSkillRatings}
        visibleTasks={visibleTasks}
        selectedTrack={prefs.selectedTrack}
        todayIso={todayIso}
        saving={savingLevel}
        onClose={() => setCalibrationModalOpen(false)}
        onSaveCalibration={handleSaveCalibration}
      />

      {/* Smart Adaptive Plan Rescheduler Modal */}
      <SmartRescheduleModal
        open={smartPlanOpen}
        visibleTasks={visibleTasks}
        overdueCount={summary.overdueTasksCount}
        rescheduledCount={rescheduledCount}
        dailyTargetMinutes={prefs.dailyTargetMinutes}
        levelProfile={levelProfile}
        todayIso={todayIso}
        applying={applyingSmartPlan}
        onClose={() => setSmartPlanOpen(false)}
        onApplyPlan={handleApplySmartPlan}
        onResetAllDatesToCsv={handleResetAllDatesToCsv}
      />

      {/* Interactive YADRO / Syntacore Interview Blitz Trainer */}
      <InterviewDrillModal
        open={drillModalOpen}
        todayIso={todayIso}
        progress={drillProgress}
        initialCategory={drillInitialCategory}
        onChangeProgress={handleUpdateDrillProgress}
        onClose={() => setDrillModalOpen(false)}
      />

      {/* Global Ctrl+K / Cmd+K Quick Search & Command Palette */}
      <CommandPaletteModal
        open={commandPaletteOpen}
        tasks={visibleTasks}
        darkMode={darkMode}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTask={(t) => setSelectedTaskId(t.id)}
        onOpenSmartReschedule={() => setSmartPlanOpen(true)}
        onOpenInterviewDrill={() => handleOpenDrill('Все')}
        onOpenNewTask={() => handleOpenNewTaskModal(todayIso)}
        onOpenCalibration={() => setCalibrationModalOpen(true)}
        onNavigateView={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RoadmapWorkspace />
    </ErrorBoundary>
  );
}
