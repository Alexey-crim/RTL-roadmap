import {
  CompetencyId,
  MergedRoadmapTask,
  ROADMAP_END_ISO,
} from '../types/roadmap';
import { addDaysToIso, formatIsoDateRu } from './csvParser';
import { COMPETENCY_DEFINITIONS, EngineeringLevelProfile } from './levelAnalytics';

export type SmartRescheduleMode =
  | 'catchup'
  | 'rebalance'
  | 'vacation'
  | 'deadline'
  | 'focus_weak';

export interface SmartRescheduleConfig {
  mode: SmartRescheduleMode;
  startDateIso: string;
  weekdayMinutes: number;
  weekendMinutes: number;
  offWeekdays: number[]; // 0=Вс, 1=Пн, 2=Вт, 3=Ср, 4=Чт, 5=Пт, 6=Сб
  maxHardPerDay: number; // 1 or 2
  pauseStartIso: string;
  pauseEndIso: string;
  targetDeadlineIso: string;
  focusSkillId: CompetencyId | 'auto_weakest';
  includeReserve: boolean;
}

export interface ScheduledDayPreview {
  isoDate: string;
  dayOfWeek: string;
  totalMinutes: number;
  taskCount: number;
  hardCount: number;
  firstTaskTitle: string;
}

export interface SmartReschedulePlan {
  /** Map of taskId -> new effective ISO date (for changed tasks only) */
  changes: Record<string, string>;
  /** Full map of taskId -> original effective ISO date (for 1-click undo) */
  previousDates: Record<string, string>;
  changedCount: number;
  totalScheduledRemaining: number;
  oldFinishIso: string | null;
  newFinishIso: string | null;
  finishDeltaDays: number;
  avgMinutesPerStudyDay: number;
  peakDayMinutes: number;
  studyDaysCount: number;
  burnoutRisk: 'low' | 'medium' | 'high';
  honestSummary: string;
  recommendedWeekdayMinutes: number;
  firstDaysPreview: ScheduledDayPreview[];
}

const RU_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return Date.UTC(y, m - 1, d);
}

function diffDaysIso(fromIso: string, toIso: string): number {
  return Math.round((isoToUtcMs(toIso) - isoToUtcMs(fromIso)) / 86_400_000);
}

function getUtcDayOfWeek(iso: string): number {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isWeekendUtc(dayOfWeek: number): boolean {
  return dayOfWeek === 0 || dayOfWeek === 6;
}

function isHardTask(task: MergedRoadmapTask): boolean {
  return task.difficulty === 'Hard' || task.difficulty === 'Expert';
}

function getSectionsForSkill(skillId: CompetencyId): Set<string> {
  const def = COMPETENCY_DEFINITIONS.find((c) => c.id === skillId);
  return new Set(def?.sections ?? []);
}

export function getDefaultSmartConfig(
  todayIso: string,
  dailyTargetMinutes: number
): SmartRescheduleConfig {
  const safeDaily = Math.max(45, Math.min(240, dailyTargetMinutes || 120));
  return {
    mode: 'catchup',
    startDateIso: todayIso,
    weekdayMinutes: safeDaily,
    weekendMinutes: Math.min(240, Math.round(safeDaily * 1.25)),
    offWeekdays: [0], // Sunday off by default for sustainable rhythm
    maxHardPerDay: 1,
    pauseStartIso: addDaysToIso(todayIso, 1),
    pauseEndIso: addDaysToIso(todayIso, 7),
    targetDeadlineIso: ROADMAP_END_ISO,
    focusSkillId: 'auto_weakest',
    includeReserve: false,
  };
}

/**
 * Computes an adaptive, deterministic, dependency-safe rescheduling plan for remaining tasks.
 * Never touches completed tasks. Preserves stage & learning sequence while packing into real daily budgets.
 */
export function computeSmartReschedulePlan(
  visibleTasks: MergedRoadmapTask[],
  levelProfile: EngineeringLevelProfile,
  config: SmartRescheduleConfig,
  todayIso: string
): SmartReschedulePlan {
  // Select eligible remaining tasks
  const remaining = visibleTasks.filter((t) => {
    if (t.done) return false;
    if (t.branch === 'Резерв' && !config.includeReserve) return false;
    return true;
  });

  // Sort strictly by learning order (stageOrder -> original CSV rowIndex)
  const ordered = [...remaining].sort((a, b) => {
    if (a.stageOrder !== b.stageOrder) return a.stageOrder - b.stageOrder;
    return a.rowIndex - b.rowIndex;
  });

  if (ordered.length === 0) {
    return {
      changes: {},
      previousDates: {},
      changedCount: 0,
      totalScheduledRemaining: 0,
      oldFinishIso: null,
      newFinishIso: null,
      finishDeltaDays: 0,
      avgMinutesPerStudyDay: 0,
      peakDayMinutes: 0,
      studyDaysCount: 0,
      burnoutRisk: 'low',
      honestSummary: 'Все задачи выбранного трека уже выполнены — пересчитывать нечего.',
      recommendedWeekdayMinutes: config.weekdayMinutes,
      firstDaysPreview: [],
    };
  }

  // Determine old finish date across remaining tasks
  const existingDates = ordered
    .map((t) => t.effectiveIsoDate)
    .filter((d): d is string => Boolean(d))
    .sort();
  const oldFinishIso = existingDates.length > 0 ? existingDates[existingDates.length - 1] : null;

  // Build task queue according to mode
  let queue: MergedRoadmapTask[] = ordered;

  if (config.mode === 'focus_weak') {
    const targetSkillId: CompetencyId =
      config.focusSkillId === 'auto_weakest'
        ? levelProfile.weakest.id
        : config.focusSkillId;
    const prioritySections = getSectionsForSkill(targetSkillId);

    // Within each stage (or current+next stage), prioritize tasks belonging to the weak skill
    // without breaking fundamental stage ordering
    const minStageOrder = ordered[0].stageOrder;
    queue = [...ordered].sort((a, b) => {
      const aNear = a.stageOrder <= minStageOrder + 1;
      const bNear = b.stageOrder <= minStageOrder + 1;
      const aPriority = aNear && prioritySections.has(a.section);
      const bPriority = bNear && prioritySections.has(b.section);
      if (aPriority !== bPriority) return aPriority ? -1 : 1;
      if (a.stageOrder !== b.stageOrder) return a.stageOrder - b.stageOrder;
      return a.rowIndex - b.rowIndex;
    });
  } else if (config.mode === 'vacation') {
    // Only reflow tasks that fall on or after pauseStartIso (or are already overdue)
    queue = ordered.filter(
      (t) =>
        !t.effectiveIsoDate ||
        t.effectiveIsoDate < todayIso ||
        t.effectiveIsoDate >= config.pauseStartIso
    );
  }

  const offSet = new Set(config.offWeekdays);
  // Ensure at least 1 active day per week so scheduler cannot loop forever
  if (offSet.size >= 7) {
    offSet.delete(1);
  }

  const startIso =
    config.mode === 'vacation'
      ? config.pauseStartIso > todayIso
        ? todayIso
        : config.pauseStartIso
      : config.startDateIso || todayIso;

  const isBlockedPauseDay = (iso: string): boolean => {
    if (config.mode !== 'vacation') return false;
    if (!config.pauseStartIso || !config.pauseEndIso) return false;
    const pStart =
      config.pauseStartIso <= config.pauseEndIso ? config.pauseStartIso : config.pauseEndIso;
    const pEnd =
      config.pauseStartIso <= config.pauseEndIso ? config.pauseEndIso : config.pauseStartIso;
    return iso >= pStart && iso <= pEnd;
  };

  // For 'deadline' mode, compute the exact required daily budget across active days between startIso and targetDeadlineIso
  let effectiveWeekdayMin = Math.max(30, config.weekdayMinutes);
  let effectiveWeekendMin = Math.max(0, config.weekendMinutes);

  const totalQueueMinutes = queue.reduce((s, t) => s + t.minutes, 0);

  if (config.mode === 'deadline') {
    const safeDeadline =
      config.targetDeadlineIso >= addDaysToIso(startIso, 7)
        ? config.targetDeadlineIso
        : addDaysToIso(startIso, 14);

    let activeWeekdaySlots = 0;
    let activeWeekendSlots = 0;
    const spanDays = Math.min(600, Math.max(7, diffDaysIso(startIso, safeDeadline) + 1));

    for (let i = 0; i < spanDays; i += 1) {
      const iso = addDaysToIso(startIso, i);
      const dow = getUtcDayOfWeek(iso);
      if (offSet.has(dow)) continue;
      if (isWeekendUtc(dow)) activeWeekendSlots += 1;
      else activeWeekdaySlots += 1;
    }

    const weightedDays = activeWeekdaySlots + activeWeekendSlots * 1.25;
    if (weightedDays > 0) {
      const neededBase = Math.ceil((totalQueueMinutes / weightedDays) * 1.06);
      effectiveWeekdayMin = Math.max(35, Math.min(360, neededBase));
      effectiveWeekendMin = Math.max(
        35,
        Math.min(420, Math.round(effectiveWeekdayMin * 1.25))
      );
    }
  }

  // Greedy chronological packing into active calendar days
  const assignedByDate = new Map<string, MergedRoadmapTask[]>();
  const newDateMap = new Map<string, string>();

  // If vacation mode left pre-pause tasks untouched, account for their minutes on those days
  if (config.mode === 'vacation') {
    const queuedIds = new Set(queue.map((t) => t.id));
    for (const t of ordered) {
      if (!queuedIds.has(t.id) && t.effectiveIsoDate) {
        const list = assignedByDate.get(t.effectiveIsoDate) ?? [];
        list.push(t);
        assignedByDate.set(t.effectiveIsoDate, list);
      }
    }
  }

  let dayCursorOffset = 0;
  let currentIso = startIso;

  const getDayBudget = (iso: string): number => {
    if (isBlockedPauseDay(iso)) return 0;
    const dow = getUtcDayOfWeek(iso);
    if (offSet.has(dow)) return 0;
    return isWeekendUtc(dow) ? effectiveWeekendMin : effectiveWeekdayMin;
  };

  const advanceToNextActiveDay = () => {
    for (let guard = 0; guard < 120; guard += 1) {
      dayCursorOffset += 1;
      const candidate = addDaysToIso(startIso, dayCursorOffset);
      if (getDayBudget(candidate) > 0) {
        currentIso = candidate;
        return;
      }
    }
    currentIso = addDaysToIso(startIso, dayCursorOffset);
  };

  // Ensure initial day is active
  if (getDayBudget(currentIso) <= 0) {
    advanceToNextActiveDay();
  }

  for (const task of queue) {
    // Try fitting task into currentIso; if over budget or hard-cap exceeded (and day already has tasks), move forward
    for (let guard = 0; guard < 400; guard += 1) {
      const budget = getDayBudget(currentIso);
      if (budget <= 0) {
        advanceToNextActiveDay();
        continue;
      }

      const existing = assignedByDate.get(currentIso) ?? [];
      const usedMinutes = existing.reduce((s, x) => s + x.minutes, 0);
      const hardCount = existing.filter(isHardTask).length;

      const fitsBudget =
        existing.length === 0 || usedMinutes + task.minutes <= Math.round(budget * 1.12);
      const fitsHardCap =
        existing.length === 0 || !isHardTask(task) || hardCount < config.maxHardPerDay;

      if (fitsBudget && fitsHardCap) {
        existing.push(task);
        assignedByDate.set(currentIso, existing);
        newDateMap.set(task.id, currentIso);
        break;
      }

      advanceToNextActiveDay();
    }
  }

  // Build diff maps
  const changes: Record<string, string> = {};
  const previousDates: Record<string, string> = {};
  for (const task of queue) {
    const nextIso = newDateMap.get(task.id);
    if (!nextIso) continue;
    previousDates[task.id] = task.isCustom
      ? task.effectiveIsoDate ?? ''
      : task.customDueDate || '';
    if (nextIso !== task.effectiveIsoDate) {
      changes[task.id] = nextIso;
    }
  }

  // Stats & Preview
  const activeDatesSorted = Array.from(assignedByDate.entries())
    .filter(([, list]) => list.length > 0)
    .sort((a, b) => a[0].localeCompare(b[0]));

  const newFinishIso =
    activeDatesSorted.length > 0
      ? activeDatesSorted[activeDatesSorted.length - 1][0]
      : oldFinishIso;

  const finishDeltaDays =
    oldFinishIso && newFinishIso ? diffDaysIso(oldFinishIso, newFinishIso) : 0;

  let peakDayMinutes = 0;
  let totalPackedMinutes = 0;
  for (const [, list] of activeDatesSorted) {
    const mins = list.reduce((s, x) => s + x.minutes, 0);
    totalPackedMinutes += mins;
    if (mins > peakDayMinutes) peakDayMinutes = mins;
  }

  const studyDaysCount = activeDatesSorted.length;
  const avgMinutesPerStudyDay =
    studyDaysCount > 0 ? Math.round(totalPackedMinutes / studyDaysCount) : 0;

  const burnoutRisk: 'low' | 'medium' | 'high' =
    avgMinutesPerStudyDay >= 210 || peakDayMinutes >= 270
      ? 'high'
      : avgMinutesPerStudyDay >= 150
        ? 'medium'
        : 'low';

  const firstDaysPreview: ScheduledDayPreview[] = activeDatesSorted
    .filter(([iso]) => iso >= startIso)
    .slice(0, 5)
    .map(([iso, list]) => ({
      isoDate: iso,
      dayOfWeek: RU_WEEKDAYS[getUtcDayOfWeek(iso)] ?? '',
      totalMinutes: list.reduce((s, x) => s + x.minutes, 0),
      taskCount: list.length,
      hardCount: list.filter(isHardTask).length,
      firstTaskTitle: list[0]?.cleanTitle ?? '',
    }));

  let honestSummary = '';
  if (burnoutRisk === 'high') {
    honestSummary = `Честно: нагрузка ~${Math.round(avgMinutesPerStudyDay / 60 * 10) / 10} ч/день с пиками до ${Math.round(peakDayMinutes / 60 * 10) / 10} ч — высокий риск выгорания и срыва приёмки 4/4. Лучше сдвинуть дедлайн на 2–4 недели или выбрать одну ветку (CPU или ASIC).`;
  } else if (burnoutRisk === 'medium') {
    honestSummary = `Плотный рабочий ритм (~${avgMinutesPerStudyDay} мин в учебный день). Удержим при дисциплине, но закладывайте 1 день отдыха в неделю на разбор багов.`;
  } else {
    honestSummary = `Устойчивый инженерный темп (~${avgMinutesPerStudyDay} мин/день, финиш ${newFinishIso ? formatIsoDateRu(newFinishIso) : '—'}): хватит времени на Verilator -Wall, Yosys и нормальные заметки.`;
  }

  return {
    changes,
    previousDates,
    changedCount: Object.keys(changes).length,
    totalScheduledRemaining: queue.length,
    oldFinishIso,
    newFinishIso,
    finishDeltaDays,
    avgMinutesPerStudyDay,
    peakDayMinutes,
    studyDaysCount,
    burnoutRisk,
    honestSummary,
    recommendedWeekdayMinutes: Math.min(240, Math.max(45, effectiveWeekdayMin)),
    firstDaysPreview,
  };
}
