import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { CompetencyId, MergedRoadmapTask } from '../types/roadmap';
import { CompetencyScore, EngineeringLevelProfile } from '../lib/levelAnalytics';
import { formatHoursDecimal } from '../lib/csvParser';

interface NextLevelGapsPanelProps {
  profile: EngineeringLevelProfile;
  selectedSkillId: CompetencyId | null;
  onSelectSkill: (id: CompetencyId) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenSectionInTable: (section: string) => void;
}

export const NextLevelGapsPanel: React.FC<NextLevelGapsPanelProps> = ({
  profile,
  selectedSkillId,
  onSelectSkill,
  onSelectTask,
  onOpenSectionInTable,
}) => {
  const [showAllGaps, setShowAllGaps] = useState(false);

  const gapList: CompetencyScore[] =
    profile.prioritizedGaps.length > 0 ? profile.prioritizedGaps : profile.competencies;
  const visibleGaps = showAllGaps ? gapList : gapList.slice(0, 4);

  return (
    <div className="surface-card p-5 flex flex-col justify-between gap-4 h-full">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Что закрыть до следующего уровня
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Самые узкие компетенции и ближайшие задачи, которые быстрее всего поднимут балл
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
            Цель {profile.nextOverallTarget.toFixed(1)} / 5.0
          </span>
        </div>

        {/* Next integer level progress bar */}
        <div className="space-y-1.5 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              До уровня <strong className="font-mono tabular-nums">{profile.nextOverallTarget}.0</strong>
            </span>
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {profile.overallLevel >= 5
                ? 'Максимум 5.0 достигнут'
                : `осталось +${profile.gapToNextOverall.toFixed(1)} балла`}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 dark:bg-blue-500 transition-[width] duration-300"
              style={{ width: `${profile.progressToNextPercent}%` }}
            />
          </div>
        </div>

        {/* Bottleneck competencies list */}
        {profile.overallLevel >= 5 ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Все 8 компетенций выведены на уровень 5.0
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Поддерживайте форму через очередь повтора и мок-собеседования.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visibleGaps.map((comp) => {
              const isSelected = selectedSkillId === comp.id;
              return (
                <div
                  key={comp.id}
                  onClick={() => onSelectSkill(comp.id)}
                  className={`py-3 first:pt-1 last:pb-1 space-y-2 cursor-pointer transition-colors rounded-md ${
                    isSelected ? 'bg-blue-50/60 dark:bg-blue-950/30 -mx-2 px-2' : ''
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {comp.title}
                    </span>
                    <span className="font-mono tabular-nums text-xs shrink-0">
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        {comp.effectiveLevel.toFixed(1)}
                      </span>
                      <span className="text-slate-400"> → {comp.nextTargetLevel}.0</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {comp.tasksNeededForNext > 0
                        ? `До ${comp.nextTargetLevel}.0: ~${comp.tasksNeededForNext} зад. · ${formatHoursDecimal(comp.minutesNeededForNext)}`
                        : comp.completedTasks < comp.totalTasks
                          ? `Закрыто ${comp.completedTasks}/${comp.totalTasks} задач`
                          : 'Все задачи блока закрыты'}
                      {comp.selfAheadOfPractice && ' · Подтверди практикой'}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenSectionInTable(comp.primarySection);
                      }}
                      className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Раздел
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Top 2 concrete uncompleted tasks */}
                  {comp.recommendedTasks.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      {comp.recommendedTasks.slice(0, 2).map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTask(task);
                          }}
                          className="w-full flex items-center justify-between gap-2 text-left text-[11px] text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 py-0.5 transition-colors"
                        >
                          <span className="truncate">
                            {task.code && (
                              <span className="font-mono text-blue-700 dark:text-blue-400 mr-1">
                                {task.code}
                              </span>
                            )}
                            {task.cleanTitle}
                          </span>
                          <span className="font-mono tabular-nums text-slate-400 shrink-0">
                            {task.difficulty} · {task.minutes}м
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {gapList.length > 4 && (
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={() => setShowAllGaps((prev) => !prev)}
            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            {showAllGaps ? 'Свернуть до топ-4' : `Показать все пробелы (${gapList.length})`}
          </button>
        </div>
      )}
    </div>
  );
};
