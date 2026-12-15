import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ExternalLink,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Save,
  Square,
  Timer,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  AcceptanceChecklist,
  countChecklistDone,
  getChecklistLabels,
  MAX_PERSONAL_NOTE_LENGTH,
  MergedRoadmapTask,
} from '../types/roadmap';
import { addDaysToIso, formatIsoDateFullRu } from '../lib/csvParser';
import { getDifficultyTextClass } from './TaskRow';

interface TaskDetailDrawerProps {
  task: MergedRoadmapTask | null;
  todayIso: string;
  hasOverride: boolean;
  saving: boolean;
  onClose: () => void;
  onSaveTaskState: (
    task: MergedRoadmapTask,
    next: {
      done: boolean;
      review: boolean;
      personalNote: string;
      checklist: AcceptanceChecklist;
      customDueDate: string;
    }
  ) => Promise<void>;
  onResetOverride: (task: MergedRoadmapTask) => Promise<void>;
  onEditCustomTask: (task: MergedRoadmapTask) => void;
  onDeleteCustomTask: (task: MergedRoadmapTask) => Promise<void>;
  focusTimer: {
    taskId: string | null;
    remainingSec: number;
    totalSec: number;
    running: boolean;
  };
  onStartFocusTimer: (task: MergedRoadmapTask, minutes: number) => void;
  onToggleFocusPause: () => void;
  onStopFocusTimer: (logMinutes: boolean) => void;
}

const CHECKLIST_KEYS: (keyof AcceptanceChecklist)[] = ['step1', 'step2', 'step3', 'step4'];

export const TaskDetailDrawer: React.FC<TaskDetailDrawerProps> = ({
  task,
  todayIso,
  hasOverride,
  saving,
  onClose,
  onSaveTaskState,
  onResetOverride,
  onEditCustomTask,
  onDeleteCustomTask,
  focusTimer,
  onStartFocusTimer,
  onToggleFocusPause,
  onStopFocusTimer,
}) => {
  const [noteDraft, setNoteDraft] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (task) {
      setNoteDraft(task.personalNote);
      setSavedFeedback(false);
      setConfirmDelete(false);
    }
  }, [task?.id, task?.personalNote]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const isNoteDirty = noteDraft !== task.personalNote;
  const checklistLabels = getChecklistLabels(task);
  const checklistCount = task.checklistDoneCount;
  const currentDueValue = task.effectiveIsoDate ?? '';

  const commitState = async (
    partial: Partial<{
      done: boolean;
      review: boolean;
      personalNote: string;
      checklist: AcceptanceChecklist;
      customDueDate: string;
    }>
  ) => {
    await onSaveTaskState(task, {
      done: partial.done ?? task.done,
      review: partial.review ?? task.review,
      personalNote: partial.personalNote ?? noteDraft.slice(0, MAX_PERSONAL_NOTE_LENGTH),
      checklist: partial.checklist ?? task.checklist,
      customDueDate:
        partial.customDueDate !== undefined
          ? partial.customDueDate
          : task.isCustom
            ? task.effectiveIsoDate ?? ''
            : task.customDueDate,
    });
  };

  const handleToggleChecklistStep = async (key: keyof AcceptanceChecklist) => {
    const nextChecklist: AcceptanceChecklist = {
      ...task.checklist,
      [key]: !task.checklist[key],
    };
    const nextCount = countChecklistDone(nextChecklist);
    // Automatically mark task done when all 4 engineering acceptance steps are checked
    const nextDone = nextCount === 4 ? true : task.done;
    await commitState({ checklist: nextChecklist, done: nextDone });
  };

  const handleDateChange = async (nextIso: string) => {
    if (task.isCustom) {
      await commitState({ customDueDate: nextIso });
    } else {
      const normalized = nextIso === (task.isoDate ?? '') ? '' : nextIso;
      await commitState({ customDueDate: normalized });
    }
  };

  const handleSaveNote = async () => {
    await commitState({ personalNote: noteDraft.slice(0, MAX_PERSONAL_NOTE_LENGTH) });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={task.title}
        className="relative z-10 w-full max-w-xl h-full bg-[#FAFDFD] dark:bg-[#0F171B] border-l border-slate-200 dark:border-slate-800 flex flex-col text-slate-900 dark:text-slate-100"
      >
        {/* Top bar */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono font-medium text-blue-700 dark:text-blue-400 shrink-0">
              {task.code ?? (task.isCustom ? 'Своя задача' : task.effectiveWeek)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{task.section}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {task.isCustom && (
              <button
                type="button"
                onClick={() => onEditCustomTask(task)}
                title="Редактировать задачу"
                aria-label="Редактировать задачу"
                className="p-1.5 rounded-md text-slate-500 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть панель задачи"
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Title & primary toggles */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold leading-snug text-slate-900 dark:text-white">
              {task.cleanTitle}
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void commitState({ done: !task.done })}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  task.done
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                {task.done ? 'Выполнено' : 'Отметить выполненной'}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void commitState({ review: !task.review })}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  task.review
                    ? 'bg-amber-600 text-white hover:bg-amber-700'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {task.review ? 'В очереди повтора' : 'На повтор'}
              </button>

              {task.materialUrl && (
                <a
                  href={task.materialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap"
                >
                  Материал
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Inline Deep Work Focus Timer */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              {focusTimer.taskId === task.id ? (
                <>
                  <div className="flex items-center gap-2 text-xs">
                    <Timer className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                      {String(Math.floor(focusTimer.remainingSec / 60)).padStart(2, '0')}:
                      {String(focusTimer.remainingSec % 60).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {focusTimer.running ? 'Фокус-сессия идёт' : 'На паузе'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onToggleFocusPause}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-700 text-white hover:bg-blue-800"
                    >
                      {focusTimer.running ? (
                        <>
                          <Pause className="w-3 h-3" />
                          Пауза
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          Продолжить
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onStopFocusTimer(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Square className="w-3 h-3" />
                      Завершить
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Timer className="w-3.5 h-3.5" />
                    Фокус-сессия (Deep Work):
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[25, 50, task.minutes]
                      .filter((v, idx, arr) => v >= 15 && arr.indexOf(v) === idx)
                      .slice(0, 3)
                      .map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => onStartFocusTimer(task, mins)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                        >
                          <Play className="w-3 h-3" />
                          {mins}м
                        </button>
                      ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Engineering Acceptance Checklist (Definition of Done) */}
          <div className="space-y-2.5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Чек-лист инженерной приёмки
              </h3>
              <span
                className={`font-mono tabular-nums text-xs font-semibold ${
                  checklistCount === 4
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-blue-700 dark:text-blue-400'
                }`}
              >
                {checklistCount}/4
              </span>
            </div>

            <div className="h-1 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-[width] duration-200 ${
                  checklistCount === 4
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-blue-700 dark:bg-blue-500'
                }`}
                style={{ width: `${(checklistCount / 4) * 100}%` }}
              />
            </div>

            <div className="space-y-1.5 pt-1">
              {CHECKLIST_KEYS.map((key, idx) => {
                const checked = task.checklist[key];
                return (
                  <label
                    key={key}
                    className="flex items-start gap-2.5 py-1 cursor-pointer select-none group"
                  >
                    <input
                      type="checkbox"
                      disabled={saving}
                      checked={checked}
                      onChange={() => void handleToggleChecklistStep(key)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600 cursor-pointer shrink-0"
                    />
                    <span
                      className={`text-xs leading-snug transition-colors ${
                        checked
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-700 dark:text-slate-200 group-hover:text-slate-950 dark:group-hover:text-white'
                      }`}
                    >
                      {checklistLabels[idx]}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Deadline Rescheduling */}
          <div className="space-y-2.5 py-4 border-y border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="task-deadline-input"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                Дедлайн и распределение по неделе
              </label>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {task.effectiveWeek}
                {task.effectiveDayOfWeek ? ` (${task.effectiveDayOfWeek})` : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                id="task-deadline-input"
                type="date"
                disabled={saving}
                value={currentDueValue}
                onChange={(e) => void handleDateChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDateChange(todayIso)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Сегодня
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleDateChange(addDaysToIso(currentDueValue || todayIso, 1))
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                +1 день
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleDateChange(addDaysToIso(currentDueValue || todayIso, 7))
                }
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                +7 дней
              </button>

              {!task.isCustom && task.isRescheduled && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDateChange(task.isoDate ?? '')}
                  className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline whitespace-nowrap"
                >
                  Вернуть {formatIsoDateFullRu(task.isoDate)}
                </button>
              )}
            </div>

            {!task.isCustom && task.isRescheduled && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                Исходная дата по плану CSV: {formatIsoDateFullRu(task.isoDate)} ({task.week})
              </p>
            )}
          </div>

          {/* Structured Metadata Grid */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Этап</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{task.stage}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Ветка</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{task.branch}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Раздел</dt>
              <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">{task.section}</dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Сложность и время</dt>
              <dd className="mt-0.5 font-mono tabular-nums">
                <span className={`font-sans font-semibold ${getDifficultyTextClass(task.difficulty)}`}>
                  {task.difficulty}
                </span>{' '}
                · {task.minutes} мин
              </dd>
            </div>
          </dl>

          {/* Original Roadmap Brief */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Ориентир и цель задачи
            </h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5">
              {task.roadmapNote || 'Описание отсутствует.'}
            </p>
          </div>

          {/* Personal Engineering Notes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="personal-note-input"
                className="text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                Личные заметки и разбор (RTL, синтез, тайминги)
              </label>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {noteDraft.length}/{MAX_PERSONAL_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="personal-note-input"
              rows={6}
              maxLength={MAX_PERSONAL_NOTE_LENGTH}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Запишите число триггеров, формулы setup/hold, результаты Yosys/Verilator или ключевые тезисы к собеседованию..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y"
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {savedFeedback
                  ? 'Заметка сохранена'
                  : isNoteDirty
                    ? 'Есть несохранённые изменения'
                    : ''}
              </span>
              <button
                type="button"
                disabled={saving || !isNoteDirty}
                onClick={() => void handleSaveNote()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Сохранить заметку
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        {(hasOverride || task.isCustom) && (
          <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs shrink-0">
            {task.isCustom ? (
              confirmDelete ? (
                <>
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    Удалить эту задачу навсегда?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      Отмена
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void onDeleteCustomTask(task)}
                      className="px-2.5 py-1 rounded-md bg-red-600 text-white hover:bg-red-700 font-medium"
                    >
                      Удалить
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-slate-500 dark:text-slate-400">
                    Пользовательская задача
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 font-medium transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Удалить задачу
                  </button>
                </>
              )
            ) : (
              <>
                <span className="text-slate-500 dark:text-slate-400">
                  Изменено относительно исходного CSV
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void onResetOverride(task)}
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 font-medium transition-colors whitespace-nowrap"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Сбросить к CSV
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
