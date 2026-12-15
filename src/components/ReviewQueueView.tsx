import React, { useMemo } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { MergedRoadmapTask } from '../types/roadmap';
import { formatDuration } from '../lib/csvParser';
import { TaskRow } from './TaskRow';

interface ReviewQueueViewProps {
  tasks: MergedRoadmapTask[];
  onToggleDone: (task: MergedRoadmapTask) => void;
  onToggleReview: (task: MergedRoadmapTask) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onGoToAllTasks: () => void;
}

export const ReviewQueueView: React.FC<ReviewQueueViewProps> = ({
  tasks,
  onToggleDone,
  onToggleReview,
  onSelectTask,
  onGoToAllTasks,
}) => {
  const reviewTasks = useMemo(() => tasks.filter((t) => t.review), [tasks]);
  const totalReviewMinutes = useMemo(
    () => reviewTasks.reduce((sum, t) => sum + t.minutes, 0),
    [reviewTasks]
  );

  const groupedByStage = useMemo(() => {
    const map = new Map<string, MergedRoadmapTask[]>();
    for (const t of reviewTasks) {
      const list = map.get(t.stage) ?? [];
      list.push(t);
      map.set(t.stage, list);
    }
    return Array.from(map.entries()).sort(
      (a, b) => (a[1][0]?.stageOrder ?? 99) - (b[1][0]?.stageOrder ?? 99)
    );
  }, [reviewTasks]);

  const upcomingConsolidations = useMemo(() => {
    return tasks.filter((t) => t.section === 'Закрепление' && !t.done).slice(0, 5);
  }, [tasks]);

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <section className="surface-card px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Очередь «На повтор»
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Задачи, которые стоит переписать с чистого листа в воскресные сессии закрепления или перед мок-собесом.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
          <span>
            Задач: <strong className="text-amber-700 dark:text-amber-400">{reviewTasks.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>Оценка: {formatDuration(totalReviewMinutes)}</span>
        </div>
      </section>

      {/* Review queue list */}
      {reviewTasks.length === 0 ? (
        <section className="surface-card p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
            <RotateCcw className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Очередь повтора пуста
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Отмечайте сложные задачи (Skid Buffer, Async FIFO, AXI ordering, делители частоты) иконкой повтора — они появятся здесь для воскресного закрепления.
          </p>
          <button
            type="button"
            onClick={onGoToAllTasks}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap"
          >
            Открыть каталог задач
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {groupedByStage.map(([stage, list]) => (
            <section
              key={stage}
              className="surface-card overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/50 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{stage}</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {list.length} · {formatDuration(list.reduce((s, t) => s + t.minutes, 0))}
                </span>
              </div>
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {list.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    showWeek
                    showDate
                    onToggleDone={onToggleDone}
                    onToggleReview={onToggleReview}
                    onSelect={onSelectTask}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Upcoming Sunday Consolidation Sessions */}
      {upcomingConsolidations.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Ближайшие воскресные закрепления
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              По плану каждое воскресенье отведено под разбор очереди повтора и практику на чистом файле
            </p>
          </div>
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {upcomingConsolidations.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                showWeek
                showDate
                onToggleDone={onToggleDone}
                onToggleReview={onToggleReview}
                onSelect={onSelectTask}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
