import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Check,
  ExternalLink,
  FileText,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Difficulty, MergedRoadmapTask } from '../types/roadmap';
import { formatDuration, formatIsoDateRu } from '../lib/csvParser';
import { getDifficultyTextClass, getShortBranchLabel } from './TaskRow';

type StatusFilter = 'all' | 'todo' | 'done' | 'review' | 'overdue' | 'custom';
type SortField = 'date' | 'minutes' | 'difficulty' | 'checklist';
type SortDir = 'asc' | 'desc';

interface TasksTableViewProps {
  tasks: MergedRoadmapTask[];
  todayIso: string;
  initialStageFilter: string;
  initialSectionFilter: string;
  onClearExternalFilters: () => void;
  onToggleDone: (task: MergedRoadmapTask) => void;
  onToggleReview: (task: MergedRoadmapTask) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenNewTaskModal: () => void;
}

const DIFFICULTY_OPTIONS: Difficulty[] = ['Easy', 'Medium', 'Hard', 'Expert', 'Практика'];
const DIFFICULTY_RANK: Record<Difficulty, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
  Expert: 4,
  Практика: 5,
};

export const TasksTableView: React.FC<TasksTableViewProps> = ({
  tasks,
  todayIso,
  initialStageFilter,
  initialSectionFilter,
  onClearExternalFilters,
  onToggleDone,
  onToggleReview,
  onSelectTask,
  onOpenNewTaskModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [stageFilter, setStageFilter] = useState<string>(initialStageFilter);
  const [sectionFilter, setSectionFilter] = useState<string>(initialSectionFilter);
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  React.useEffect(() => {
    setStageFilter(initialStageFilter);
  }, [initialStageFilter]);

  React.useEffect(() => {
    setSectionFilter(initialSectionFilter);
  }, [initialSectionFilter]);

  const stages = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      if (!map.has(t.stage)) map.set(t.stage, t.stageOrder);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([name]) => name);
  }, [tasks]);

  const sections = useMemo(() => {
    return Array.from(new Set(tasks.map((t) => t.section))).sort((a, b) =>
      a.localeCompare(b, 'ru')
    );
  }, [tasks]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (statusFilter === 'todo' && t.done) return false;
      if (statusFilter === 'done' && !t.done) return false;
      if (statusFilter === 'review' && !t.review) return false;
      if (
        statusFilter === 'overdue' &&
        (t.done || !t.effectiveIsoDate || t.effectiveIsoDate >= todayIso)
      ) {
        return false;
      }
      if (statusFilter === 'custom' && !t.isCustom) return false;
      if (stageFilter !== 'all' && t.stage !== stageFilter) return false;
      if (sectionFilter !== 'all' && t.section !== sectionFilter) return false;
      if (difficultyFilter !== 'all' && t.difficulty !== difficultyFilter) return false;
      if (q) {
        const haystack =
          `${t.title} ${t.roadmapNote} ${t.personalNote} ${t.section} ${t.effectiveWeek} ${t.stage}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'minutes') {
        return (a.minutes - b.minutes) * mult;
      }
      if (sortField === 'difficulty') {
        return (DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]) * mult;
      }
      if (sortField === 'checklist') {
        return (a.checklistDoneCount - b.checklistDoneCount) * mult;
      }
      // Default: date
      const da = a.effectiveIsoDate ?? '9999-12-31';
      const db = b.effectiveIsoDate ?? '9999-12-31';
      if (da !== db) return da.localeCompare(db) * mult;
      return (a.rowIndex - b.rowIndex) * mult;
    });
  }, [
    tasks,
    todayIso,
    searchQuery,
    statusFilter,
    stageFilter,
    sectionFilter,
    difficultyFilter,
    sortField,
    sortDir,
  ]);

  const filteredMinutes = useMemo(
    () => filtered.reduce((sum, t) => sum + t.minutes, 0),
    [filtered]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    stageFilter !== 'all' ||
    sectionFilter !== 'all' ||
    difficultyFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setStageFilter('all');
    setSectionFilter('all');
    setDifficultyFilter('all');
    onClearExternalFilters();
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'checklist' || field === 'minutes' ? 'desc' : 'asc');
    }
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="surface-card p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по коду, названию, заметкам (FIFO, AXI, SVA, R4.4.1)..."
              className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white dark:focus:bg-slate-950"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Очистить поиск"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Segmented status filter */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg shrink-0 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Все' },
                { id: 'todo', label: 'В работе' },
                { id: 'done', label: 'Сделано' },
                { id: 'overdue', label: 'Просрочено' },
                { id: 'review', label: 'На повтор' },
                { id: 'custom', label: 'Свои' },
              ] as { id: StatusFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === opt.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dropdown selectors + Add task */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Фильтр по этапу"
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Все этапы</option>
            {stages.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Фильтр по разделу"
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Все разделы</option>
            {sections.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <select
            aria-label="Фильтр по сложности"
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Любая сложность</option>
            {DIFFICULTY_OPTIONS.map((diff) => (
              <option key={diff} value={diff}>
                {diff}
              </option>
            ))}
          </select>

          <div className="ml-auto flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              Найдено: {filtered.length} · {formatDuration(filteredMinutes)}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-sans font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Сбросить
              </button>
            )}
          </div>
        </div>
      </section>

      {/* High-Density Data Table */}
      <section className="surface-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              Задачи по выбранным условиям не найдены
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Измените фильтры или создайте собственную задачу в этом разделе.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  Сбросить фильтры
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewTaskModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить задачу
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 w-10">
                    <span className="sr-only">Статус</span>
                  </th>
                  <th className="py-2.5 px-3">Задача</th>
                  <th className="py-2.5 px-3 hidden md:table-cell whitespace-nowrap">Раздел</th>
                  <th className="py-2.5 px-3 hidden lg:table-cell whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('date')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Дедлайн
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 hidden sm:table-cell whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('difficulty')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Сложность
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 hidden xl:table-cell text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('checklist')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Приёмка
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('minutes')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      Время
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filtered.map((task) => {
                  const branchTag = getShortBranchLabel(task.branch);
                  const isOverdue =
                    !task.done &&
                    Boolean(task.effectiveIsoDate) &&
                    task.effectiveIsoDate! < todayIso;

                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => onToggleDone(task)}
                          aria-label={
                            task.done
                              ? 'Отметить как невыполненную'
                              : 'Отметить как выполненную'
                          }
                          className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center transition-colors ${
                            task.done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:border-blue-600 bg-white dark:bg-slate-900'
                          }`}
                        >
                          {task.done && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </button>
                      </td>

                      <td className="py-2.5 px-3 align-top max-w-md">
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="text-left block w-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                        >
                          <div className="flex items-baseline gap-1.5">
                            {task.code && (
                              <span className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400 shrink-0">
                                {task.code}
                              </span>
                            )}
                            <span
                              className={`font-medium leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors ${
                                task.done
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {task.cleanTitle}
                            </span>
                            {task.isCustom && (
                              <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400 shrink-0">
                                · Своя
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="truncate">{task.roadmapNote}</span>
                            {branchTag && (
                              <span className="shrink-0 text-slate-700 dark:text-slate-300 font-medium">
                                · {branchTag}
                              </span>
                            )}
                            {task.hasPersonalNote && (
                              <span className="shrink-0 inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                                <FileText className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </button>
                      </td>

                      <td className="py-2.5 px-3 align-top hidden md:table-cell text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {task.section}
                      </td>

                      <td className="py-2.5 px-3 align-top hidden lg:table-cell text-xs whitespace-nowrap font-mono tabular-nums">
                        <div
                          className={
                            isOverdue
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : task.isRescheduled
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {task.effectiveWeekNumber !== null
                            ? `Н${String(task.effectiveWeekNumber).padStart(2, '0')}`
                            : 'Резерв'}
                          {task.effectiveIsoDate ? ` · ${formatIsoDateRu(task.effectiveIsoDate)}` : ''}
                        </div>
                        {task.isRescheduled && task.isoDate && (
                          <div className="text-[10px] text-slate-400 line-through">
                            было {formatIsoDateRu(task.isoDate)}
                          </div>
                        )}
                      </td>

                      <td
                        className={`py-2.5 px-3 align-top hidden sm:table-cell text-xs font-medium whitespace-nowrap ${getDifficultyTextClass(
                          task.difficulty
                        )}`}
                      >
                        {task.difficulty}
                      </td>

                      <td className="py-2.5 px-3 align-top hidden xl:table-cell text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            task.checklistDoneCount === 4
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : task.checklistDoneCount > 0
                                ? 'text-blue-700 dark:text-blue-400 font-medium'
                                : 'text-slate-400 dark:text-slate-500'
                          }
                        >
                          {task.checklistDoneCount}/4
                        </span>
                      </td>

                      <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {task.minutes} мин
                      </td>

                      <td className="py-2.5 pl-2 pr-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleReview(task)}
                            title={task.review ? 'Убрать из повтора' : 'Добавить на повтор'}
                            aria-label={task.review ? 'Убрать из повтора' : 'Добавить на повтор'}
                            className={`p-1.5 rounded-md transition-colors ${
                              task.review
                                ? 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50'
                                : 'text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          {task.materialUrl && (
                            <a
                              href={task.materialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Открыть материал"
                              aria-label="Открыть материал"
                              className="p-1.5 rounded-md text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
