import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  CalendarClock,
  CheckCircle2,
  Gauge,
  Moon,
  Newspaper,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { ActiveView, MergedRoadmapTask } from '../types/roadmap';
import { formatIsoDateRu } from '../lib/csvParser';

interface CommandPaletteModalProps {
  open: boolean;
  tasks: MergedRoadmapTask[];
  darkMode: boolean;
  onClose: () => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenSmartReschedule: () => void;
  onOpenInterviewDrill: () => void;
  onOpenNewTask: () => void;
  onOpenCalibration: () => void;
  onNavigateView: (view: ActiveView) => void;
  onToggleDarkMode: () => void;
}

interface QuickAction {
  id: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  tasks,
  darkMode,
  onClose,
  onSelectTask,
  onOpenSmartReschedule,
  onOpenInterviewDrill,
  onOpenNewTask,
  onOpenCalibration,
  onNavigateView,
  onToggleDarkMode,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const actions: QuickAction[] = useMemo(
    () => [
      {
        id: 'act_smart_plan',
        label: 'Умное изменение плана',
        hint: 'Закрыть долг, задать ритм, паузу или сжать под дедлайн',
        icon: CalendarClock,
        run: () => {
          onClose();
          onOpenSmartReschedule();
        },
      },
      {
        id: 'act_drill',
        label: 'Блиц-тренажёр собеса YADRO / Syntacore',
        hint: '24 реальных инженерных вопроса (STA, CDC, AXI, RV32I)',
        icon: Brain,
        run: () => {
          onClose();
          onOpenInterviewDrill();
        },
      },
      {
        id: 'act_new_task',
        label: 'Добавить свою задачу',
        hint: 'Создать кастомную задачу в выбранную неделю',
        icon: Plus,
        run: () => {
          onClose();
          onOpenNewTask();
        },
      },
      {
        id: 'act_market',
        label: 'Открыть «Рынок и новости»',
        hint: 'Честный аудит, живые новости и трекер откликов/моков',
        icon: Newspaper,
        run: () => {
          onClose();
          onNavigateView('market');
        },
      },
      {
        id: 'act_skills',
        label: 'Открыть карту грейдов и ЗП',
        hint: 'Объёмный радар, симулятор и модули SDC/Python',
        icon: Gauge,
        run: () => {
          onClose();
          onNavigateView('skills');
        },
      },
      {
        id: 'act_calibration',
        label: 'Калибровка уровня 0–5',
        hint: 'Быстро обновить стартовую самооценку по 8 навыкам',
        icon: SlidersHorizontal,
        run: () => {
          onClose();
          onOpenCalibration();
        },
      },
      {
        id: 'act_theme',
        label: darkMode ? 'Включить светлую тему' : 'Включить тёмную тему',
        hint: 'Переключить цветовую схему интерфейса',
        icon: darkMode ? Sun : Moon,
        run: () => {
          onToggleDarkMode();
          onClose();
        },
      },
    ],
    [
      darkMode,
      onClose,
      onOpenSmartReschedule,
      onOpenInterviewDrill,
      onOpenNewTask,
      onNavigateView,
      onOpenCalibration,
      onToggleDarkMode,
    ]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const matchedActions = useMemo(() => {
    if (!normalizedQuery) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(normalizedQuery) ||
        a.hint.toLowerCase().includes(normalizedQuery)
    );
  }, [actions, normalizedQuery]);

  const matchedTasks = useMemo(() => {
    if (!normalizedQuery) return tasks.filter((t) => !t.done).slice(0, 6);
    const matches: MergedRoadmapTask[] = [];
    for (const t of tasks) {
      const hay = `${t.code ?? ''} ${t.title} ${t.section} ${t.stage} ${t.roadmapNote} ${t.personalNote}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        matches.push(t);
        if (matches.length >= 10) break;
      }
    }
    return matches;
  }, [tasks, normalizedQuery]);

  const totalItems = matchedActions.length + matchedTasks.length;

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [normalizedQuery]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (totalItems > 0 ? (prev + 1) % totalItems : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (totalItems > 0 ? (prev - 1 + totalItems) % totalItems : 0));
      } else if (e.key === 'Enter' && totalItems > 0) {
        e.preventDefault();
        if (activeIndex < matchedActions.length) {
          matchedActions[activeIndex]?.run();
        } else {
          const task = matchedTasks[activeIndex - matchedActions.length];
          if (task) {
            onClose();
            onSelectTask(task);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, totalItems, activeIndex, matchedActions, matchedTasks, onClose, onSelectTask]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4">
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Быстрый поиск и команды"
        className="relative z-10 w-full max-w-xl bg-[#FAFDFD] dark:bg-[#0F171B] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Search Input */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск задачи (R7, Async FIFO, AXI, SVA...) или команды..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[62vh] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {matchedActions.length > 0 && (
            <div className="py-2">
              <p className="px-4 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Быстрые действия
              </p>
              {matchedActions.map((act, idx) => {
                const Icon = act.icon;
                const isSelected = activeIndex === idx;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={act.run}
                    className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0 text-blue-700 dark:text-blue-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{act.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {act.hint}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div className="py-2">
              <p className="px-4 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                {normalizedQuery ? `Задачи программы (${matchedTasks.length})` : 'Ближайшие незакрытые задачи'}
              </p>
              {matchedTasks.map((task, idx) => {
                const globalIdx = matchedActions.length + idx;
                const isSelected = activeIndex === globalIdx;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(globalIdx)}
                    onClick={() => {
                      onClose();
                      onSelectTask(task);
                    }}
                    className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-blue-50 dark:bg-blue-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {task.done && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline mr-1.5 -mt-0.5" />
                        )}
                        {task.code && (
                          <span className="font-mono text-blue-700 dark:text-blue-400 mr-1.5">
                            {task.code}
                          </span>
                        )}
                        {task.cleanTitle}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {task.section} · {task.effectiveWeek}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      {task.effectiveIsoDate ? formatIsoDateRu(task.effectiveIsoDate) : 'Резерв'} · {task.minutes}м
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {totalItems === 0 && (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Ничего не найдено по запросу «{query}».
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between text-[11px] text-slate-400 font-mono">
          <span>↑↓ выбор · Enter открыть · Esc закрыть</span>
          <span>Ctrl+K / ⌘K</span>
        </div>
      </div>
    </div>
  );
};
