import React from 'react';
import { Check } from 'lucide-react';
import {
  CAREER_GRADES,
  CareerStanding,
  SELECTABLE_GRADE_IDS,
  SelectableGradeId,
} from '../lib/careerGrades';

interface CareerAccumulationBarProps {
  currentStanding: CareerStanding;
  projectedStanding: CareerStanding;
  simulatedStanding: CareerStanding;
  simulatorActive: boolean;
  targetGradeId: SelectableGradeId;
  bottleneckTitle?: string;
  onSelectTargetGrade: (gradeId: SelectableGradeId) => void;
}

const MAX_SCALE = 5.0;

function scoreToPercent(score: number): number {
  return Math.max(0, Math.min(100, (score / MAX_SCALE) * 100));
}

export const CareerAccumulationBar: React.FC<CareerAccumulationBarProps> = ({
  currentStanding,
  projectedStanding,
  simulatedStanding,
  simulatorActive,
  targetGradeId,
  bottleneckTitle,
  onSelectTargetGrade,
}) => {
  const activeStanding = simulatorActive ? simulatedStanding : currentStanding;
  const currentPct = scoreToPercent(currentStanding.effectiveScore);
  const projectedPct = scoreToPercent(projectedStanding.effectiveScore);
  const simulatedPct = scoreToPercent(simulatedStanding.effectiveScore);

  const milestones = SELECTABLE_GRADE_IDS.map((gid) =>
    CAREER_GRADES.find((g) => g.id === gid)!
  );

  const nextGrade = activeStanding.nextGrade;
  const remainingToNext = nextGrade
    ? Math.max(0, Math.round((nextGrade.minScore - activeStanding.effectiveScore) * 10) / 10)
    : 0;

  return (
    <div className="px-6 sm:px-8 py-5 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] bg-slate-50/35 dark:bg-[#0B1419]/45 space-y-4">
      {/* Top Row: Status + Compact Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-slate-900 dark:text-white">
            Шкала накопления уровня
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          {activeStanding.bottleneckCapped && bottleneckTitle ? (
            <span className="text-amber-700 dark:text-amber-400 font-medium">
              Грейд ограничен базовой осью «{bottleneckTitle}»
            </span>
          ) : nextGrade ? (
            <span className="text-slate-600 dark:text-slate-300">
              До{' '}
              <strong className="text-slate-900 dark:text-white">{nextGrade.shortLabel}</strong>{' '}
              осталось{' '}
              <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                +{remainingToNext.toFixed(1)}
              </span>{' '}
              балла
            </span>
          ) : (
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
              Достигнут верхний порог шкалы (Senior RTL)
            </span>
          )}
        </div>

        {/* Unboxed inline legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
            Сейчас {currentStanding.effectiveScore.toFixed(1)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-500/45 border border-violet-500/70" />
            После трека {projectedStanding.effectiveScore.toFixed(1)}
          </span>
          {simulatorActive && (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Симулятор {simulatedStanding.effectiveScore.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      {/* Main Horizontal Accumulation Bar */}
      <div className="pt-1 pb-1">
        <div className="relative h-3.5 w-full rounded-full bg-slate-200/75 dark:bg-[#99F6E4]/[0.09]">
          {/* Projected Track Fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-violet-500/18 dark:bg-violet-400/20 border-r-2 border-dashed border-violet-500/70 dark:border-violet-400/70 transition-[width] duration-300"
            style={{ width: `${projectedPct}%` }}
            title={`Прогноз после прохождения трека: ${projectedStanding.effectiveScore.toFixed(1)} / 5.0 (${projectedStanding.grade.label})`}
          />

          {/* Simulator Live Fill Preview */}
          {simulatorActive && (
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-emerald-500/25 dark:bg-emerald-400/25 transition-[width] duration-200"
              style={{ width: `${simulatedPct}%` }}
            />
          )}

          {/* Current Accumulated Progress Fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] transition-[width] duration-500"
            style={{ width: `${currentPct}%` }}
          />

          {/* Internal Grade Threshold Dividers */}
          {milestones.map((m) => {
            const leftPct = scoreToPercent(m.minScore);
            const reached = activeStanding.effectiveScore >= m.minScore;
            return (
              <div
                key={`divider-${m.id}`}
                style={{ left: `${leftPct}%` }}
                className={`absolute top-0 bottom-0 w-px -translate-x-1/2 pointer-events-none ${
                  reached
                    ? 'bg-white/55 dark:bg-slate-900/50'
                    : 'bg-slate-300/90 dark:bg-slate-700'
                }`}
              />
            );
          })}

          {/* Current Position Thumb */}
          <div
            style={{ left: `${currentPct}%` }}
            title={`Текущий накопленный уровень: ${currentStanding.effectiveScore.toFixed(1)} / 5.0`}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white dark:bg-slate-950 border-[3px] border-blue-600 dark:border-blue-400 shadow-sm transition-[left] duration-500 z-10"
          />

          {/* Simulator Position Thumb (when active) */}
          {simulatorActive && (
            <div
              style={{ left: `${simulatedPct}%` }}
              title={`В симуляторе: ${simulatedStanding.effectiveScore.toFixed(1)} / 5.0`}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-950 shadow-sm transition-[left] duration-200 z-20"
            />
          )}
        </div>

        {/* Desktop / Tablet Proportional Milestone Axis */}
        <div className="hidden sm:block relative h-14 mt-1.5">
          {/* Start anchor at 0% */}
          <div className="absolute left-0 top-0 flex flex-col items-start">
            <div className="w-px h-2 bg-slate-300 dark:bg-slate-700 ml-1" />
            <span className="mt-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Старт
            </span>
            <span className="font-mono tabular-nums text-[10px] text-slate-400 dark:text-slate-500">
              0.0
            </span>
          </div>

          {/* 5 Clickable Grade Milestones aligned to exact score thresholds */}
          {milestones.map((m) => {
            const leftPct = scoreToPercent(m.minScore);
            const isReached = activeStanding.effectiveScore >= m.minScore;
            const isCurrentGrade = activeStanding.grade.id === m.id;
            const isTarget = targetGradeId === m.id;

            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectTargetGrade(m.id as SelectableGradeId)}
                style={{ left: `${leftPct}%` }}
                title={`${m.label} · порог ${m.minScore.toFixed(1)}/5 · ${m.salaryLabel} — нажмите, чтобы выбрать целью`}
                className="group absolute top-0 -translate-x-1/2 flex flex-col items-center focus-visible:outline-none"
              >
                {/* Tick stem + status dot */}
                <div className="flex flex-col items-center">
                  <div
                    className={`w-px h-2 transition-colors ${
                      isTarget
                        ? 'bg-amber-500'
                        : isReached
                          ? 'bg-blue-600 dark:bg-blue-400'
                          : 'bg-slate-300 dark:bg-slate-700 group-hover:bg-slate-400'
                    }`}
                  />
                </div>

                {/* Grade Label */}
                <span
                  className={`mt-1 inline-flex items-center gap-1 text-[11.5px] leading-tight whitespace-nowrap transition-colors ${
                    isCurrentGrade
                      ? 'font-bold text-blue-700 dark:text-blue-400'
                      : isTarget
                        ? 'font-bold text-amber-700 dark:text-amber-400'
                        : isReached
                          ? 'font-semibold text-slate-800 dark:text-slate-200'
                          : 'font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                  }`}
                >
                  {isReached && (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  {m.shortLabel}
                </span>

                {/* Threshold + Compact Salary */}
                <span
                  className={`mt-0.5 font-mono tabular-nums text-[10px] leading-tight whitespace-nowrap ${
                    isTarget
                      ? 'text-amber-700/90 dark:text-amber-400/90 font-medium'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {m.minScore.toFixed(1)} · {m.shortSalaryLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile Responsive Milestone Grid (zero overlap on small screens) */}
        <div className="grid grid-cols-5 gap-1.5 mt-3 sm:hidden">
          {milestones.map((m) => {
            const isReached = activeStanding.effectiveScore >= m.minScore;
            const isCurrentGrade = activeStanding.grade.id === m.id;
            const isTarget = targetGradeId === m.id;

            return (
              <button
                key={`mob-${m.id}`}
                type="button"
                onClick={() => onSelectTargetGrade(m.id as SelectableGradeId)}
                className={`px-1.5 py-2 rounded-xl border text-center transition-colors ${
                  isTarget
                    ? 'border-amber-400/80 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                    : isCurrentGrade
                      ? 'border-blue-500/70 bg-blue-50/70 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300'
                      : isReached
                        ? 'border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                }`}
              >
                <div className="text-[11px] font-semibold truncate">{m.shortLabel}</div>
                <div className="font-mono tabular-nums text-[10px] opacity-80 mt-0.5">
                  {m.minScore.toFixed(1)}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
