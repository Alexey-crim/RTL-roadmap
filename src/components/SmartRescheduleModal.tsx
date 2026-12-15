import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  Flame,
  RotateCcw,
  Sliders,
  Target,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import { CompetencyId, MergedRoadmapTask, ROADMAP_END_ISO } from '../types/roadmap';
import { COMPETENCY_DEFINITIONS, EngineeringLevelProfile } from '../lib/levelAnalytics';
import { addDaysToIso, formatDuration, formatIsoDateFullRu, formatIsoDateRu } from '../lib/csvParser';
import {
  computeSmartReschedulePlan,
  getDefaultSmartConfig,
  SmartRescheduleConfig,
  SmartRescheduleMode,
  SmartReschedulePlan,
} from '../lib/smartScheduler';

interface SmartRescheduleModalProps {
  open: boolean;
  visibleTasks: MergedRoadmapTask[];
  overdueCount: number;
  rescheduledCount: number;
  dailyTargetMinutes: number;
  levelProfile: EngineeringLevelProfile;
  todayIso: string;
  applying: boolean;
  onClose: () => void;
  onApplyPlan: (plan: SmartReschedulePlan, nextDailyTargetMinutes: number) => Promise<void>;
  onResetAllDatesToCsv: () => Promise<void>;
}

const MODE_OPTIONS: {
  id: SmartRescheduleMode;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'catchup',
    label: 'Закрыть долг',
    hint: 'Плавно разложит просрочку и остаток от сегодня без перегруза',
    icon: Zap,
  },
  {
    id: 'rebalance',
    label: 'Мой ритм',
    hint: 'Перестроит план под ваши минуты в будни/выходные и дни отдыха',
    icon: Sliders,
  },
  {
    id: 'vacation',
    label: 'Пауза / Сессия',
    hint: 'Вырежет окно отпуска или экзаменов и аккуратно сдвинет хвост',
    icon: CalendarOff,
  },
  {
    id: 'deadline',
    label: 'Под дедлайн',
    hint: 'Рассчитает нужный темп к выбранной дате (например, к Импульсу)',
    icon: Target,
  },
  {
    id: 'focus_weak',
    label: 'Ускорить слабый навык',
    hint: 'Вытянет задачи самого слабого сектора радара ближе к старту',
    icon: Flame,
  },
];

const WEEKDAY_CHIPS: { day: number; label: string }[] = [
  { day: 1, label: 'Пн' },
  { day: 2, label: 'Вт' },
  { day: 3, label: 'Ср' },
  { day: 4, label: 'Чт' },
  { day: 5, label: 'Пт' },
  { day: 6, label: 'Сб' },
  { day: 0, label: 'Вс' },
];

export const SmartRescheduleModal: React.FC<SmartRescheduleModalProps> = ({
  open,
  visibleTasks,
  overdueCount,
  rescheduledCount,
  dailyTargetMinutes,
  levelProfile,
  todayIso,
  applying,
  onClose,
  onApplyPlan,
  onResetAllDatesToCsv,
}) => {
  const [config, setConfig] = useState<SmartRescheduleConfig>(() =>
    getDefaultSmartConfig(todayIso, dailyTargetMinutes)
  );
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    if (open) {
      const base = getDefaultSmartConfig(todayIso, dailyTargetMinutes);
      setConfig({
        ...base,
        mode: overdueCount > 0 ? 'catchup' : 'rebalance',
      });
      setConfirmResetAll(false);
    }
  }, [open, todayIso, dailyTargetMinutes, overdueCount]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !applying) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, applying, onClose]);

  const plan = useMemo(() => {
    if (!open) return null;
    return computeSmartReschedulePlan(visibleTasks, levelProfile, config, todayIso);
  }, [open, visibleTasks, levelProfile, config, todayIso]);

  if (!open || !plan) return null;

  const toggleOffDay = (day: number) => {
    setConfig((prev) => {
      const exists = prev.offWeekdays.includes(day);
      if (!exists && prev.offWeekdays.length >= 6) return prev; // Keep at least 1 study day
      return {
        ...prev,
        offWeekdays: exists
          ? prev.offWeekdays.filter((d) => d !== day)
          : [...prev.offWeekdays, day],
      };
    });
  };

  const activeModeMeta = MODE_OPTIONS.find((m) => m.id === config.mode)!;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={() => {
          if (!applying) onClose();
        }}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Умное изменение плана"
        className="relative z-10 w-full max-w-3xl max-h-[90vh] bg-[#FAFDFD] dark:bg-[#0F171B] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <CalendarClock className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Умное изменение плана
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Перестраивает только незакрытые задачи с сохранением порядка этапов · есть откат в 1 клик
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={applying}
            onClick={onClose}
            aria-label="Закрыть окно планировщика"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Mode selector */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = config.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, mode: opt.id }))}
                  className={`p-2.5 rounded-lg border text-left transition-colors space-y-1 ${
                    active
                      ? 'border-blue-600 dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300">
            <strong className="text-slate-900 dark:text-white">{activeModeMeta.label}: </strong>
            {activeModeMeta.hint}
            {overdueCount > 0 && config.mode === 'catchup'
              ? ` (сейчас просрочено: ${overdueCount} зад.)`
              : ''}
          </p>

          {/* Scenario-specific & shared controls */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
            {/* Vacation Dates */}
            {config.mode === 'vacation' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Начало паузы / сессии
                  </label>
                  <input
                    type="date"
                    value={config.pauseStartIso}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, pauseStartIso: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Конец паузы (включительно)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={config.pauseEndIso}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, pauseEndIso: e.target.value }))
                      }
                      className="flex-1 px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          pauseEndIso: addDaysToIso(prev.pauseStartIso, 6),
                        }))
                      }
                      className="px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-mono hover:bg-white dark:hover:bg-slate-800"
                    >
                      7д
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          pauseEndIso: addDaysToIso(prev.pauseStartIso, 13),
                        }))
                      }
                      className="px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-mono hover:bg-white dark:hover:bg-slate-800"
                    >
                      14д
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Target Deadline */}
            {config.mode === 'deadline' && (
              <div className="space-y-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    Целевая дата завершения программы
                  </label>
                  <input
                    type="date"
                    value={config.targetDeadlineIso}
                    min={addDaysToIso(todayIso, 7)}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, targetDeadlineIso: e.target.value }))
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, targetDeadlineIso: '2027-04-15' }))
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] hover:border-blue-500"
                  >
                    15 апр 2027 (под набор YADRO Импульс)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, targetDeadlineIso: ROADMAP_END_ISO }))
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] hover:border-blue-500"
                  >
                    31 мая 2027 (базовый план)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, targetDeadlineIso: '2027-07-15' }))
                    }
                    className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] hover:border-blue-500"
                  >
                    15 июл 2027 (щадящий)
                  </button>
                </div>
              </div>
            )}

            {/* Weak skill selector */}
            {config.mode === 'focus_weak' && (
              <div className="space-y-1.5 pb-3 border-b border-slate-200 dark:border-slate-800">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Какую компетенцию вытянуть в приоритет
                </label>
                <select
                  value={config.focusSkillId}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      focusSkillId: e.target.value as CompetencyId | 'auto_weakest',
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                >
                  <option value="auto_weakest">
                    Авто: самый слабый сектор ({levelProfile.weakest.title} ·{' '}
                    {levelProfile.weakest.effectiveLevel.toFixed(1)}/5)
                  </option>
                  {COMPETENCY_DEFINITIONS.map((def) => {
                    const comp = levelProfile.competencies.find((c) => c.id === def.id);
                    return (
                      <option key={def.id} value={def.id}>
                        {def.title} ({comp ? comp.effectiveLevel.toFixed(1) : '0.0'}/5)
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* Daily Minutes Budgets (hidden in deadline mode since auto-calculated) */}
            {config.mode !== 'deadline' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Будни (Пн–Пт)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {formatDuration(config.weekdayMinutes)} / день
                    </span>
                  </div>
                  <input
                    type="range"
                    min={45}
                    max={240}
                    step={15}
                    value={config.weekdayMinutes}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, weekdayMinutes: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Выходные (Сб–Вс)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {config.weekendMinutes === 0
                        ? 'Выходной'
                        : `${formatDuration(config.weekendMinutes)} / день`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={300}
                    step={15}
                    value={config.weekendMinutes}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, weekendMinutes: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Off-days + Hard-task protection + Start date */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Дни отдыха (без задач)
                </p>
                <div className="flex items-center gap-1">
                  {WEEKDAY_CHIPS.map((w) => {
                    const isOff = config.offWeekdays.includes(w.day);
                    return (
                      <button
                        key={w.day}
                        type="button"
                        onClick={() => toggleOffDay(w.day)}
                        className={`w-8 h-7 rounded-md text-xs font-medium transition-colors ${
                          isOff
                            ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.maxHardPerDay === 1}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        maxHardPerDay: e.target.checked ? 1 : 2,
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-700"
                  />
                  Макс. 1 Hard/Expert в день
                </label>

                {config.mode !== 'vacation' && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Старт:</span>
                    <input
                      type="date"
                      value={config.startDateIso}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, startDateIso: e.target.value }))
                      }
                      className="px-2 py-1 rounded-md text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Live Impact Preview */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
              <div className="p-4 space-y-0.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Изменится дат</p>
                <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                  {plan.changedCount}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    из {plan.totalScheduledRemaining}
                  </span>
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  учебных дней: {plan.studyDaysCount}
                </p>
              </div>

              <div className="p-4 space-y-0.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Новый финиш программы
                </p>
                <p className="font-mono tabular-nums text-lg font-bold text-blue-700 dark:text-blue-400">
                  {plan.newFinishIso ? formatIsoDateFullRu(plan.newFinishIso) : '—'}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {plan.oldFinishIso ? `было: ${formatIsoDateRu(plan.oldFinishIso)}` : ''}
                  {plan.finishDeltaDays !== 0
                    ? ` (${plan.finishDeltaDays > 0 ? `+${plan.finishDeltaDays}` : plan.finishDeltaDays} дн.)`
                    : ' · без сдвига'}
                </p>
              </div>

              <div className="p-4 space-y-0.5">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Средняя нагрузка / пик
                </p>
                <p
                  className={`font-mono tabular-nums text-lg font-bold ${
                    plan.burnoutRisk === 'high'
                      ? 'text-red-700 dark:text-red-400'
                      : plan.burnoutRisk === 'medium'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatDuration(plan.avgMinutesPerStudyDay)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  пик дня: {formatDuration(plan.peakDayMinutes)}
                </p>
              </div>
            </div>

            {/* Honest feasibility note */}
            <div
              className={`px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs ${
                plan.burnoutRisk === 'high'
                  ? 'bg-red-50/70 dark:bg-red-950/25 text-red-900 dark:text-red-200'
                  : 'bg-slate-50/70 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300'
              }`}
            >
              {plan.burnoutRisk === 'high' ? (
                <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              )}
              <span>{plan.honestSummary}</span>
            </div>

            {/* First 5 days preview */}
            {plan.firstDaysPreview.length > 0 && (
              <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Ближайшие 5 учебных дней после пересчёта
                </p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {plan.firstDaysPreview.map((day) => (
                    <div
                      key={day.isoDate}
                      className="py-1.5 flex items-center justify-between gap-3"
                    >
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 shrink-0 w-24">
                        {formatIsoDateRu(day.isoDate)} ({day.dayOfWeek})
                      </span>
                      <span className="truncate text-slate-500 dark:text-slate-400 flex-1">
                        {day.firstTaskTitle}
                        {day.taskCount > 1 ? ` + ещё ${day.taskCount - 1}` : ''}
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                        {day.taskCount} зад. · {formatDuration(day.totalMinutes)}
                        {day.hardCount > 0 ? ` · Hard:${day.hardCount}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {rescheduledCount > 0 &&
              (confirmResetAll ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    Вернуть все {rescheduledCount} дат к CSV?
                  </span>
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() => void onResetAllDatesToCsv()}
                    className="px-2.5 py-1 rounded-md bg-red-600 text-white hover:bg-red-700 font-medium"
                  >
                    Да, сбросить
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="text-slate-500 hover:underline"
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => setConfirmResetAll(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Сбросить переносы к CSV ({rescheduledCount})
                </button>
              ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={applying}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={applying || plan.changedCount === 0}
              onClick={() => void onApplyPlan(plan, plan.recommendedWeekdayMinutes)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5 hidden" />
              {applying
                ? 'Пересчитываем...'
                : `Применить план (${plan.changedCount} зад.)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
