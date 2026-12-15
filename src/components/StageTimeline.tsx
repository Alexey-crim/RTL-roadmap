import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { StageStats } from '../lib/analytics';
import { formatHoursDecimal } from '../lib/csvParser';

interface StageTimelineProps {
  stages: StageStats[];
  onOpenStage: (stage: string) => void;
  onOpenSkillsMatrix: () => void;
}

export const StageTimeline: React.FC<StageTimelineProps> = ({
  stages,
  onOpenStage,
  onOpenSkillsMatrix,
}) => {
  const coreStages = stages.filter((s) => s.stageOrder < 99);
  const reserveStage = stages.find((s) => s.stageOrder === 99);

  return (
    <section className="surface-card overflow-hidden">
      <div className="px-6 py-4.5 border-b border-slate-200/75 dark:border-[#99F6E4]/[0.07] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Таймлайн 6 этапов подготовки
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Контрольные вехи маршрута от базового RTL до мок-собеседования · нажмите на этап для фильтрации
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSkillsMatrix}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
        >
          Матрица 14 разделов
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Horizontal 6-column connected timeline on desktop, 2-col grid on tablet, 1-col on mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/70 dark:divide-[#99F6E4]/[0.07]">
        {coreStages.map((st) => {
          const isCompleted = st.total > 0 && st.completed === st.total;
          const isInProgress = st.completed > 0 && !isCompleted;

          return (
            <button
              key={st.stage}
              type="button"
              onClick={() => onOpenStage(st.stage)}
              className="group p-5 text-left flex flex-col justify-between gap-3.5 hover:bg-slate-50/75 dark:hover:bg-[#132027]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    {st.firstWeek}–{st.lastWeek}
                  </span>
                  <span
                    className={`font-semibold ${
                      isCompleted
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : isInProgress
                          ? 'text-blue-700 dark:text-blue-400'
                          : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {st.percent}%
                  </span>
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full bg-slate-100 dark:bg-[#99F6E4]/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#0F766E] to-[#2DD4BF] rounded-full transition-[width] duration-300"
                    style={{ width: `${st.percent}%` }}
                  />
                </div>

                <h3 className="text-[13px] font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors leading-snug">
                  {st.stageOrder}. {st.shortTitle}
                </h3>

                {st.milestoneHint && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {st.milestoneHint}
                  </p>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-[#99F6E4]/[0.06] flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>
                  {st.completed}/{st.total}
                </span>
                <span>{formatHoursDecimal(st.totalMinutes)}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Optional Reserve strip when enabled */}
      {reserveStage && (
        <button
          type="button"
          onClick={() => onOpenStage(reserveStage.stage)}
          className="w-full px-6 py-3 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] bg-slate-50/55 dark:bg-[#0B1419]/60 hover:bg-slate-100/70 dark:hover:bg-[#132027]/70 flex items-center justify-between text-xs transition-colors"
        >
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {reserveStage.stage} — дополнительные задачи по желанию
          </span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {reserveStage.completed}/{reserveStage.total} · {formatHoursDecimal(reserveStage.totalMinutes)}
          </span>
        </button>
      )}
    </section>
  );
};
