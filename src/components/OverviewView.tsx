import React, { useState } from 'react';
import {
  ArrowRight,
  Brain,
  Calendar,
  CalendarClock,
  Clock,
  Play,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ActiveView,
  MergedRoadmapTask,
  SkillRatingsMap,
  TrackPreference,
} from '../types/roadmap';
import {
  HeatmapDayCell,
  PaceWeekPoint,
  ProgressSummary,
  StageStats,
  WeekStats,
} from '../lib/analytics';
import { EngineeringLevelProfile } from '../lib/levelAnalytics';
import { evaluateCareerStanding } from '../lib/careerGrades';
import { HonestReadinessAudit } from '../lib/marketIntel';
import {
  formatDuration,
  formatHoursDecimal,
  formatIsoDateFullRu,
  formatIsoDateRu,
} from '../lib/csvParser';
import { TaskRow } from './TaskRow';
import { PaceChart } from './PaceChart';
import { ActivityHeatmap } from './ActivityHeatmap';
import { StageTimeline } from './StageTimeline';

interface OverviewViewProps {
  summary: ProgressSummary;
  stageStats: StageStats[];
  activeWeek: WeekStats | undefined;
  focusQueue: {
    label: string;
    isoDate: string | null;
    tasks: MergedRoadmapTask[];
    overdueTasks: MergedRoadmapTask[];
  };
  paceData: {
    points: PaceWeekPoint[];
    currentWeekNumber: number;
  };
  heatmapData: {
    weeks: HeatmapDayCell[][];
    monthMarkers: { weekIndex: number; label: string }[];
    activeDaysCount: number;
    fullyCompletedDaysCount: number;
  };
  todayIso: string;
  selectedTrack: TrackPreference;
  dailyTargetMinutes: number;
  levelProfile: EngineeringLevelProfile;
  honestAudit: HonestReadinessAudit;
  isCalibrated: boolean;
  onToggleDone: (task: MergedRoadmapTask) => void;
  onToggleReview: (task: MergedRoadmapTask) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenWeek: (week: string, highlightDate?: string) => void;
  onOpenStageInTable: (stage: string) => void;
  onNavigateView: (view: ActiveView) => void;
  onOpenNewTaskModal: (presetDate?: string) => void;
  onOpenCalibration: () => void;
  onOpenSmartReschedule: () => void;
  onOpenInterviewDrill: () => void;
  todayFocusMinutes: number;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  summary,
  stageStats,
  activeWeek,
  focusQueue,
  paceData,
  heatmapData,
  todayIso,
  selectedTrack,
  dailyTargetMinutes,
  levelProfile,
  honestAudit,
  isCalibrated,
  onToggleDone,
  onToggleReview,
  onSelectTask,
  onOpenWeek,
  onOpenStageInTable,
  onNavigateView,
  onOpenNewTaskModal,
  onOpenCalibration,
  onOpenSmartReschedule,
  onOpenInterviewDrill,
  todayFocusMinutes,
}) => {
  const [focusTab, setFocusTab] = useState<'today' | 'overdue'>('today');

  const focusMinutes = focusQueue.tasks.reduce((sum, t) => sum + t.minutes, 0);
  const focusCompleted = focusQueue.tasks.filter((t) => t.done).length;
  const estDaysLeft =
    dailyTargetMinutes > 0 ? Math.ceil(summary.remainingMinutes / dailyTargetMinutes) : 0;

  const currentStanding = evaluateCareerStanding(levelProfile.skillScoresMap);
  const projectedMap = levelProfile.competencies.reduce((acc, c) => {
    acc[c.id] = c.projectedTrackLevel;
    return acc;
  }, {} as SkillRatingsMap);
  const projectedStanding = evaluateCareerStanding(projectedMap, 0);

  const trackLabel =
    selectedTrack === 'cpu'
      ? 'Ветка CPU (RISC-V)'
      : selectedTrack === 'asic'
        ? 'Ветка ASIC (GDSII)'
        : 'Общая база + обе ветки';

  const deltaTasks = summary.scheduleDeltaTasks;
  const deltaStatusText =
    deltaTasks > 0
      ? `Опережение +${deltaTasks} зад.`
      : deltaTasks < 0
        ? `Отставание ${deltaTasks} зад.`
        : 'Ровно по графику';

  const activeFocusTasks =
    focusTab === 'overdue' && focusQueue.overdueTasks.length > 0
      ? focusQueue.overdueTasks
      : focusQueue.tasks;

  const nextActionTask =
    focusQueue.tasks.find((t) => !t.done) ?? focusQueue.overdueTasks[0] ?? null;

  return (
    <div className="space-y-8">
      {/* 1. Balanced Executive Hero + 3 Interactive KPI Pillars */}
      <section className="surface-card overflow-hidden">
        <div className="h-[2px] w-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] opacity-85" />
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 min-w-0">
              <p className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">
                1 дек 2026 — 31 мая 2027 · {trackLabel}
                {todayFocusMinutes > 0 ? ` · сегодня в фокусе ${todayFocusMinutes} мин` : ''}
              </p>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight text-balance">
                План подготовки YADRO RTL
              </h1>

              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                {nextActionTask && (
                  <button
                    type="button"
                    onClick={() => onSelectTask(nextActionTask)}
                    className="h-10 inline-flex items-center gap-2 px-4 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] shadow-[0_2px_12px_rgba(13,148,136,0.26)] transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Продолжить обучение
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenSmartReschedule}
                  className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 border border-[#DCE7E9] dark:border-[#99F6E4]/[0.11] bg-slate-50/70 dark:bg-[#132027] hover:border-[#14B8A6]/50 hover:bg-white dark:hover:bg-[#182931] transition-colors whitespace-nowrap"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Умный план
                </button>
              </div>
            </div>

            {/* Clean Hardware Telemetry Readout */}
            <div className="flex items-end justify-between lg:flex-col lg:items-end gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-200/70 dark:border-[#99F6E4]/[0.07] shrink-0">
              <div className="font-mono tabular-nums text-4xl sm:text-[44px] font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                {summary.percentComplete}
                <span className="text-xl sm:text-2xl font-medium text-blue-600 dark:text-blue-400 ml-0.5">
                  %
                </span>
              </div>
              <div className="text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                <p>
                  <strong className="text-slate-800 dark:text-slate-200">
                    {summary.completedTasks}
                  </strong>{' '}
                  из {summary.totalTasks} задач
                </p>
                <p className="mt-0.5">
                  {formatHoursDecimal(summary.completedMinutes)} /{' '}
                  {formatHoursDecimal(summary.totalMinutes)} · ~{estDaysLeft} дн.
                </p>
              </div>
            </div>
          </div>

          {/* Crisp Sea-Wave Mint → Azure Progress Rail */}
          <div className="h-2 w-full bg-slate-100 dark:bg-[#99F6E4]/[0.08] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] rounded-full transition-[width] duration-300"
              style={{ width: `${summary.percentComplete}%` }}
            />
          </div>
        </div>

        {/* 3 Balanced Interactive KPI Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] bg-slate-50/45 dark:bg-[#0B1419]/60 divide-y md:divide-y-0 md:divide-x divide-slate-200/75 dark:divide-[#99F6E4]/[0.07]">
          {/* Pillar 1: Schedule & Pace */}
          <button
            type="button"
            onClick={() => onNavigateView('weeks')}
            className="p-5 sm:px-7 text-left hover:bg-white/80 dark:hover:bg-[#132027]/70 transition-colors group space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Темп по графику
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <p
              className={`font-mono tabular-nums text-xl font-bold ${
                deltaTasks > 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : deltaTasks < 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-900 dark:text-white'
              }`}
            >
              {deltaStatusText}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Просрочено: {summary.overdueTasksCount} · На повтор: {summary.reviewCount}
            </p>
          </button>

          {/* Pillar 2: Engineering Level & Salary Grade */}
          <button
            type="button"
            onClick={() => onNavigateView('skills')}
            className="p-5 sm:px-7 text-left hover:bg-white/80 dark:hover:bg-[#132027]/70 transition-colors group space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Уровень и грейд RTL
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-xl font-bold text-blue-700 dark:text-blue-400">
                {levelProfile.overallLevel.toFixed(1)}
                <span className="text-xs font-normal text-slate-400">/5</span>
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {currentStanding.grade.shortLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              {currentStanding.salaryDisplay} → финиш {projectedStanding.grade.shortLabel}
            </p>
          </button>

          {/* Pillar 3: Honest Readiness & Verification */}
          <button
            type="button"
            onClick={() => onNavigateView('market')}
            className="p-5 sm:px-7 text-left hover:bg-white/80 dark:hover:bg-[#132027]/70 transition-colors group space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Честная готовность
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white">
                {honestAudit.overallHonestScore}
                <span className="text-xs font-normal text-slate-400">/100</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                приёмка 4/4: {honestAudit.verificationIntegrityPercent}%
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
              Hard/Exp: {honestAudit.hardExpertDone}/{honestAudit.hardExpertTotal} · Моков: {honestAudit.mockCount} · GitHub: {honestAudit.portfolioDoneCount}/{honestAudit.portfolioTotalCount}
            </p>
          </button>
        </div>
      </section>

      {/* 2. Primary Action Workspace Split: Today's Tasks (7 cols) + Active Week & Quick Tools (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Focus Queue (7 cols) */}
        <section className="xl:col-span-7 surface-card overflow-hidden">
          <div className="px-6 py-4.5 border-b border-slate-200/75 dark:border-[#99F6E4]/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {focusTab === 'overdue' && focusQueue.overdueTasks.length > 0
                  ? 'Просроченные задачи'
                  : focusQueue.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {focusTab === 'overdue' && focusQueue.overdueTasks.length > 0
                  ? `${focusQueue.overdueTasks.length} задач до ${formatIsoDateRu(todayIso)}`
                  : focusQueue.isoDate
                    ? `${formatIsoDateFullRu(focusQueue.isoDate)} · ${focusCompleted}/${focusQueue.tasks.length} выполнено · ${formatDuration(focusMinutes)}`
                    : 'План закрыт'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {focusQueue.overdueTasks.length > 0 && (
                <div className="segmented-rail">
                  <button
                    type="button"
                    onClick={() => setFocusTab('today')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      focusTab === 'today'
                        ? 'segmented-item-active'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Сегодня
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusTab('overdue')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      focusTab === 'overdue'
                        ? 'segmented-item-active !text-red-700 dark:!text-red-400'
                        : 'text-amber-700 dark:text-amber-400 hover:text-red-700 dark:hover:text-red-400'
                    }`}
                  >
                    Долг ({focusQueue.overdueTasks.length})
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onOpenNewTaskModal(focusQueue.isoDate ?? todayIso)}
                className="h-8 inline-flex items-center gap-1 px-3 rounded-xl border border-[#DCE7E9] dark:border-[#99F6E4]/[0.1] bg-slate-50/70 dark:bg-[#132027] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/50 hover:bg-white dark:hover:bg-[#182931] transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Задача
              </button>
            </div>
          </div>

          {activeFocusTasks.length > 0 ? (
            <div className="divide-y divide-slate-200/70 dark:divide-[#99F6E4]/[0.06]">
              {activeFocusTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  todayIso={todayIso}
                  showDate={focusTab === 'overdue'}
                  onToggleDone={onToggleDone}
                  onToggleReview={onToggleReview}
                  onSelect={onSelectTask}
                />
              ))}
            </div>
          ) : (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Все задачи на сегодня закрыты
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Отличный темп. Можно прогнать 5-минутный блиц собеседования или перейти к следующей неделе.
              </p>
            </div>
          )}
        </section>

        {/* Right Column: Active Week + Quick Engineering Shortcuts (5 cols) */}
        <div className="xl:col-span-5 space-y-6">
          {/* Active Week Card */}
          <section className="surface-card overflow-hidden">
            <div className="px-6 py-4.5 border-b border-slate-200/75 dark:border-[#99F6E4]/[0.07] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {activeWeek ? `${activeWeek.week} · ${activeWeek.shortTopic}` : 'Текущая неделя'}
                </h2>
                {activeWeek && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {activeWeek.stage}
                  </p>
                )}
              </div>
              {activeWeek && (
                <span className="font-mono tabular-nums text-sm font-bold text-blue-700 dark:text-blue-400 shrink-0">
                  {activeWeek.percent}%
                </span>
              )}
            </div>

            {activeWeek && (
              <div className="p-6 space-y-4">
                <div className="h-1.5 w-full bg-slate-100 dark:bg-[#99F6E4]/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#0F766E] to-[#2DD4BF] rounded-full transition-[width] duration-300"
                    style={{ width: `${activeWeek.percent}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {formatIsoDateFullRu(activeWeek.firstIsoDate)} —{' '}
                    {formatIsoDateFullRu(activeWeek.lastIsoDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {formatDuration(activeWeek.completedMinutes)} /{' '}
                    {formatDuration(activeWeek.totalMinutes)}
                  </span>
                </div>

                <div className="pt-3 border-t border-slate-200/70 dark:border-[#99F6E4]/[0.06] space-y-1">
                  {activeWeek.tasks
                    .filter((t) => !t.done)
                    .slice(0, 4)
                    .map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTask(t)}
                        className="w-full flex items-center justify-between gap-2 text-left py-2 px-2.5 -mx-2.5 rounded-xl text-xs hover:bg-slate-50 dark:hover:bg-[#132027] hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                      >
                        <span className="truncate text-slate-800 dark:text-slate-200">
                          {t.code ? (
                            <span className="font-mono text-blue-700 dark:text-blue-400 mr-1.5">
                              {t.code}
                            </span>
                          ) : null}
                          {t.cleanTitle}
                        </span>
                        <span className="font-mono tabular-nums text-slate-400 shrink-0">
                          {t.effectiveIsoDate ? formatIsoDateRu(t.effectiveIsoDate) : ''} · {t.minutes}м
                        </span>
                      </button>
                    ))}
                  {activeWeek.tasks.every((t) => t.done) && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 py-1">
                      Все задачи этой недели выполнены.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenWeek(activeWeek.week)}
                  className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl border border-[#DCE7E9] dark:border-[#99F6E4]/[0.1] bg-slate-50/70 dark:bg-[#132027] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#14B8A6]/50 hover:bg-white dark:hover:bg-[#182931] transition-colors whitespace-nowrap"
                >
                  Открыть расписание недели
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </section>

          {/* Harmonized Quick Tools */}
          <section className="surface-card overflow-hidden divide-y divide-slate-200/70 dark:divide-[#99F6E4]/[0.06]">
            <button
              type="button"
              onClick={onOpenInterviewDrill}
              className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-[#132027]/70 transition-colors group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/70 dark:border-amber-800/40 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Brain className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    Блиц-тренажёр собеса YADRO
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    24 вопроса по STA, CDC, AXI, SVA · сразу влияет на шансы
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenCalibration}
              className="w-full px-6 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-[#132027]/70 transition-colors group"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/40 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                    {isCalibrated ? 'Обновить калибровку навыков' : 'Задать стартовый уровень (30 сек)'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    Учтём ваш текущий опыт в грейде и карте компетенций
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </section>
        </div>
      </div>

      {/* 3. Visual Analytics Row: Pace Chart + 27-Week Activity Heatmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-6 flex flex-col">
          <PaceChart
            points={paceData.points}
            currentWeekNumber={paceData.currentWeekNumber}
            projectedFinishIso={summary.projectedFinishIso}
            onSelectWeek={(weekName) => onOpenWeek(weekName)}
          />
        </div>

        <div className="xl:col-span-6 flex flex-col">
          <ActivityHeatmap
            weeks={heatmapData.weeks}
            monthMarkers={heatmapData.monthMarkers}
            activeDaysCount={heatmapData.activeDaysCount}
            fullyCompletedDaysCount={heatmapData.fullyCompletedDaysCount}
            onSelectDay={(weekName, isoDate) => onOpenWeek(weekName, isoDate)}
          />
        </div>
      </div>

      {/* 4. Horizontal 6-Stage Timeline */}
      <StageTimeline
        stages={stageStats}
        onOpenStage={onOpenStageInTable}
        onOpenSkillsMatrix={() => onNavigateView('skills')}
      />
    </div>
  );
};
