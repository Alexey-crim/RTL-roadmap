import React from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { Difficulty, MergedRoadmapTask } from '../types/roadmap';
import { formatIsoDateRu } from '../lib/csvParser';

export function getDifficultyTextClass(difficulty: Difficulty): string {
  switch (difficulty) {
    case 'Easy':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Medium':
      return 'text-slate-600 dark:text-slate-300';
    case 'Hard':
      return 'text-amber-700 dark:text-amber-400';
    case 'Expert':
      return 'text-red-700 dark:text-red-400';
    case 'Практика':
      return 'text-blue-700 dark:text-blue-400';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

export function getShortBranchLabel(branch: string): string | null {
  if (branch === 'Ветка А: CPU (RISC-V)') return 'Ветка А · CPU';
  if (branch === 'Ветка Б: ASIC (GDSII)') return 'Ветка Б · ASIC';
  if (branch === 'Резерв') return 'Резерв';
  return null;
}

interface TaskRowProps {
  task: MergedRoadmapTask;
  todayIso?: string;
  onToggleDone: (task: MergedRoadmapTask) => void;
  onToggleReview: (task: MergedRoadmapTask) => void;
  onSelect: (task: MergedRoadmapTask) => void;
  showDate?: boolean;
  showWeek?: boolean;
}

export const TaskRow: React.FC<TaskRowProps> = ({
  task,
  todayIso,
  onToggleDone,
  onToggleReview,
  onSelect,
  showDate = false,
  showWeek = false,
}) => {
  const branchTag = getShortBranchLabel(task.branch);
  const isOverdue =
    Boolean(todayIso && task.effectiveIsoDate) &&
    !task.done &&
    task.effectiveIsoDate! < todayIso!;

  return (
    <div className="group flex items-start gap-3.5 px-6 py-4 hover:bg-slate-50/75 dark:hover:bg-[#132027]/65 transition-colors">
      {/* Done checkbox */}
      <button
        type="button"
        onClick={() => onToggleDone(task)}
        aria-label={task.done ? 'Отметить как невыполненную' : 'Отметить как выполненную'}
        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          task.done
            ? 'bg-[#0D9488] border-[#0D9488] text-white shadow-xs'
            : 'border-slate-300 dark:border-[#99F6E4]/20 hover:border-[#14B8A6] dark:hover:border-[#2DD4BF] bg-white dark:bg-[#0B1419]'
        }`}
      >
        {task.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
      </button>

      {/* Main clickable task body */}
      <button
        type="button"
        onClick={() => onSelect(task)}
        className="flex-1 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
      >
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {task.code && (
            <span className="font-mono text-xs font-medium text-blue-700 dark:text-blue-400 shrink-0">
              {task.code}
            </span>
          )}
          <span
            className={`text-sm font-medium leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors ${
              task.done
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {task.cleanTitle}
          </span>
          {task.isCustom && (
            <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
              · Своя
            </span>
          )}
        </div>

        {task.roadmapNote && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
            {task.roadmapNote}
          </p>
        )}

        {/* Zero-pill unboxed metadata strip */}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
          <span>{task.section}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-medium ${getDifficultyTextClass(task.difficulty)}`}>
            {task.difficulty}
          </span>
          {branchTag && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700 dark:text-slate-300 font-medium">{branchTag}</span>
            </>
          )}
          {showWeek && (
            <>
              <span aria-hidden="true">·</span>
              <span>{task.effectiveWeek}</span>
            </>
          )}
          {showDate && task.effectiveIsoDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatIsoDateRu(task.effectiveIsoDate)}
                {task.effectiveDayOfWeek ? `, ${task.effectiveDayOfWeek}` : ''}
              </span>
            </>
          )}
          {task.isRescheduled && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-400 font-medium">
                перенесено
              </span>
            </>
          )}
          {isOverdue && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-600 dark:text-red-400 font-medium">
                просрочено
              </span>
            </>
          )}
          {task.checklistDoneCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`font-mono tabular-nums ${
                  task.checklistDoneCount === 4
                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                приёмка {task.checklistDoneCount}/4
              </span>
            </>
          )}
          {task.hasPersonalNote && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400">
                <FileText className="w-3 h-3" />
                заметка
              </span>
            </>
          )}
        </div>
      </button>

      {/* Right controls: Duration, Review flag, Material link */}
      <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 w-14 text-right whitespace-nowrap">
          {task.minutes} мин
        </span>

        <button
          type="button"
          onClick={() => onToggleReview(task)}
          title={task.review ? 'Убрать из повтора' : 'Добавить на повтор'}
          aria-label={task.review ? 'Убрать из повтора' : 'Добавить на повтор'}
          className={`p-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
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
            title="Открыть учебный материал"
            aria-label="Открыть учебный материал"
            className="p-1.5 rounded-md text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
};
