import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GitBranch,
  Plus,
} from 'lucide-react';
import { MergedRoadmapTask, TrackPreference } from '../types/roadmap';
import { groupTasksByDay, WeekStats } from '../lib/analytics';
import {
  formatDuration,
  formatIsoDateFullRu,
  formatIsoDateRu,
} from '../lib/csvParser';
import { TaskRow } from './TaskRow';

interface WeeksViewProps {
  weeks: WeekStats[];
  selectedWeekName: string;
  highlightedDate: string | null;
  todayIso: string;
  dailyTargetMinutes: number;
  selectedTrack: TrackPreference;
  onSelectWeek: (weekName: string) => void;
  onChangeTrack: (track: TrackPreference) => void;
  onToggleDone: (task: MergedRoadmapTask) => void;
  onToggleReview: (task: MergedRoadmapTask) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenNewTaskModal: (presetDate?: string) => void;
}

const STAGE_FILTER_LABELS: Record<number, string> = {
  1: '1. База',
  2: '2. FSM и CDC',
  3: '3. AMBA и SVA',
  4: '4. Спец. + Си',
  5: '5. Проект',
  6: '6. Дожим',
  99: 'Резерв',
};

export const WeeksView: React.FC<WeeksViewProps> = ({
  weeks,
  selectedWeekName,
  highlightedDate,
  todayIso,
  dailyTargetMinutes,
  selectedTrack,
  onSelectWeek,
  onChangeTrack,
  onToggleDone,
  onToggleReview,
  onSelectTask,
  onOpenNewTaskModal,
}) => {
  const [stageFilter, setStageFilter] = useState<number | 'all'>('all');
  const [navigatorOpen, setNavigatorOpen] = useState(true);

  const currentIdx = Math.max(
    0,
    weeks.findIndex((w) => w.week === selectedWeekName)
  );
  const currentWeek = weeks[currentIdx] ?? weeks[0];

  const availableStages = useMemo(() => {
    const orders = new Set<number>();
    for (const w of weeks) {
      orders.add(w.stageOrder);
    }
    return Array.from(orders).sort((a, b) => a - b);
  }, [weeks]);

  const visibleWeeks = useMemo(() => {
    if (stageFilter === 'all') return weeks;
    return weeks.filter((w) => w.stageOrder === stageFilter);
  }, [weeks, stageFilter]);

  const dayGroups = useMemo(() => {
    if (!currentWeek) return [];
    return groupTasksByDay(currentWeek.tasks);
  }, [currentWeek]);

  // Smooth scroll to highlighted day if navigated from Heatmap
  useEffect(() => {
    if (!highlightedDate) return;
    const el = document.getElementById(`day-group-${highlightedDate}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedDate, selectedWeekName]);

  if (!currentWeek) {
    return (
      <div className="surface-card p-10 text-center text-sm text-slate-500">
        Нет недель для отображения при текущих фильтрах.
      </div>
    );
  }

  const branchFocusText =
    selectedTrack === 'cpu' && currentWeek.cpuFocus
      ? currentWeek.cpuFocus
      : selectedTrack === 'asic' && currentWeek.asicFocus
        ? currentWeek.asicFocus
        : currentWeek.focusDescription;

  return (
    <div className="space-y-6">
      {/* Topic-Aware 27-Week Selector Navigator */}
      <section className="surface-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Карта недель и тем
            </h2>
            <span className="text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums">
              · {visibleWeeks.length} из {weeks.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setNavigatorOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
          >
            {navigatorOpen ? (
              <>
                Свернуть карту
                <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Показать все недели
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        {navigatorOpen && (
          <>
            {/* Compact stage filter rail */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <div className="segmented-rail">
                <button
                  type="button"
                  onClick={() => setStageFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${
                    stageFilter === 'all'
                      ? 'segmented-item-active'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Все этапы
                </button>
                {availableStages.map((order) => (
                  <button
                    key={order}
                    type="button"
                    onClick={() => setStageFilter(order)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${
                      stageFilter === order
                        ? 'segmented-item-active'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {STAGE_FILTER_LABELS[order] ?? `Этап ${order}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Readable, calm topic tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
              {visibleWeeks.map((w) => {
                const isSelected = w.week === currentWeek.week;
                const isDone = w.total > 0 && w.completed === w.total;
                const isTodayWeek =
                  Boolean(w.firstIsoDate && w.lastIsoDate) &&
                  todayIso >= w.firstIsoDate! &&
                  todayIso <= w.lastIsoDate!;

                return (
                  <button
                    key={w.week}
                    type="button"
                    onClick={() => onSelectWeek(w.week)}
                    title={`${w.week} — ${w.topicTitle} (${w.completed}/${w.total})`}
                    className={`group relative px-3.5 py-2.5 rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 overflow-hidden ${
                      isSelected
                        ? 'bg-[#0F766E] dark:bg-[#132930] border-[#0F766E] dark:border-[#2DD4BF]/55 text-white dark:text-[#CCFBF1] shadow-[0_2px_10px_rgba(15,118,110,0.2)]'
                        : isDone
                          ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-950 dark:text-emerald-200 hover:border-emerald-400/80'
                          : isTodayWeek
                            ? 'bg-blue-50/55 dark:bg-[#10242A] border-blue-300/80 dark:border-blue-800/70 text-slate-900 dark:text-white hover:border-blue-500'
                            : 'bg-slate-50/60 dark:bg-[#121E24] border-slate-200/70 dark:border-[#99F6E4]/[0.06] text-slate-800 dark:text-slate-200 hover:border-[#14B8A6]/45 hover:bg-white dark:hover:bg-[#16252C]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-bold leading-none">
                        {w.shortLabel}
                        {isTodayWeek && !isSelected && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400"
                            title="Текущая неделя"
                          />
                        )}
                      </span>
                      <span
                        className={`font-mono tabular-nums text-[10.5px] leading-none ${
                          isSelected
                            ? 'text-[#CCFBF1]'
                            : isDone
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {w.percent}%
                      </span>
                    </div>

                    <p
                      className={`mt-1.5 text-[11.5px] font-medium leading-snug truncate ${
                        isSelected
                          ? 'text-white dark:text-[#EAF3F4]'
                          : 'text-slate-700 dark:text-slate-200 group-hover:text-slate-950 dark:group-hover:text-white'
                      }`}
                    >
                      {w.shortTopic}
                    </p>

                    <div
                      className={`mt-2 h-[2px] w-full rounded-full overflow-hidden ${
                        isSelected ? 'bg-white/25 dark:bg-[#99F6E4]/15' : 'bg-slate-200/70 dark:bg-[#99F6E4]/[0.08]'
                      }`}
                    >
                      <div
                        className={`h-full transition-[width] duration-200 ${
                          isSelected
                            ? 'bg-[#99F6E4] dark:bg-[#2DD4BF]'
                            : 'bg-gradient-to-r from-[#0F766E] to-[#2DD4BF]'
                        }`}
                        style={{ width: `${w.percent}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Selected Week Header with Clear Topic & Purpose */}
      <section className="surface-card overflow-hidden">
        <div className="h-[2px] w-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] opacity-75" />
        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                  {currentWeek.week}
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentWeek.stage}</span>
                {currentWeek.firstIsoDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatIsoDateFullRu(currentWeek.firstIsoDate)} —{' '}
                      {formatIsoDateFullRu(currentWeek.lastIsoDate)}
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white text-balance">
                {currentWeek.topicTitle}
              </h1>

              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                {branchFocusText}
              </p>

              {/* Show both branch focus lines when viewing 'all' during specialization weeks */}
              {selectedTrack === 'all' && (currentWeek.cpuFocus || currentWeek.asicFocus) && (
                <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {currentWeek.cpuFocus && (
                    <span>
                      <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                        CPU:
                      </strong>{' '}
                      {currentWeek.cpuFocus}
                    </span>
                  )}
                  {currentWeek.asicFocus && (
                    <span>
                      <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                        ASIC:
                      </strong>{' '}
                      {currentWeek.asicFocus}
                    </span>
                  )}
                </div>
              )}

              {currentWeek.sections.length > 0 && (
                <div className="pt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                  <span className="text-slate-400 dark:text-slate-500">Темы недели:</span>
                  {currentWeek.sections.map((sec, idx) => (
                    <React.Fragment key={sec}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span className="font-medium text-slate-700 dark:text-slate-300">{sec}</span>
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenNewTaskModal(currentWeek.firstIsoDate ?? todayIso)}
                className="h-9 inline-flex items-center gap-1 px-3.5 rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/60 dark:bg-blue-950/35 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-100/70 dark:hover:bg-blue-950/60 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить задачу
              </button>
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => onSelectWeek(weeks[currentIdx - 1].week)}
                className="h-9 inline-flex items-center gap-1 px-3 rounded-xl border border-[#DCE7E9] dark:border-[#99F6E4]/[0.1] bg-slate-50/70 dark:bg-[#132027] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#182931] disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                Пред.
              </button>
              <button
                type="button"
                disabled={currentIdx >= weeks.length - 1}
                onClick={() => onSelectWeek(weeks[currentIdx + 1].week)}
                className="h-9 inline-flex items-center gap-1 px-3 rounded-xl border border-[#DCE7E9] dark:border-[#99F6E4]/[0.1] bg-slate-50/70 dark:bg-[#132027] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#182931] disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
              >
                След.
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Week progress bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>
                Выполнено {currentWeek.completed} из {currentWeek.total} ({currentWeek.percent}%)
              </span>
              <span>
                {formatDuration(currentWeek.completedMinutes)} /{' '}
                {formatDuration(currentWeek.totalMinutes)}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-[#99F6E4]/[0.08] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] rounded-full transition-[width] duration-300"
                style={{ width: `${currentWeek.percent}%` }}
              />
            </div>
          </div>

          {/* Branch split contextual switch for Weeks 18-24 */}
          {currentWeek.hasBranchSplit && (
            <div className="pt-4 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <GitBranch className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                <span>
                  Неделя специализации: выберите ветку, чтобы видеть только свою дневную нагрузку.
                </span>
              </div>
              <div className="segmented-rail shrink-0">
                {(
                  [
                    { id: 'all', label: 'Обе' },
                    { id: 'cpu', label: 'CPU' },
                    { id: 'asic', label: 'ASIC' },
                  ] as { id: TrackPreference; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeTrack(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      selectedTrack === opt.id
                        ? 'segmented-item-active'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Day-by-Day Groups */}
      <div className="space-y-4">
        {dayGroups.map((group) => {
          const isToday = group.isoDate === todayIso;
          const isHighlighted = Boolean(highlightedDate && group.isoDate === highlightedDate);
          const overTarget = group.totalMinutes > dailyTargetMinutes;

          return (
            <section
              key={group.key}
              id={group.isoDate ? `day-group-${group.isoDate}` : undefined}
              className={`surface-card overflow-hidden transition-colors ${
                isHighlighted || isToday
                  ? 'ring-1 ring-[#14B8A6]/65 dark:ring-[#2DD4BF]/55'
                  : ''
              }`}
            >
              <div className="px-5 py-3.5 bg-slate-50/60 dark:bg-[#0B1419]/65 border-b border-slate-200/75 dark:border-[#99F6E4]/[0.07] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {group.isoDate ? (
                    <>
                      <span>{group.dayOfWeek}</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatIsoDateRu(group.isoDate)}
                      </span>
                      {isToday && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                            ·
                          </span>
                          <span className="text-blue-700 dark:text-blue-400">Сегодня</span>
                        </>
                      )}
                    </>
                  ) : (
                    <span>Резервные задачи (без фиксированной даты)</span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>
                    {group.completedCount}/{group.tasks.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={overTarget ? 'text-amber-700 dark:text-amber-400 font-medium' : ''}>
                    {formatDuration(group.totalMinutes)}
                    {group.isoDate ? ` / цель ${formatDuration(dailyTargetMinutes)}` : ''}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-200/70 dark:divide-[#99F6E4]/[0.06]">
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    todayIso={todayIso}
                    onToggleDone={onToggleDone}
                    onToggleReview={onToggleReview}
                    onSelect={onSelectTask}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
