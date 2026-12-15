import React from 'react';
import { Check, RotateCcw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { CompetencyId, SkillRatingsMap } from '../types/roadmap';
import { EngineeringLevelProfile } from '../lib/levelAnalytics';
import {
  CAREER_GRADES,
  CareerStanding,
  SelectableGradeId,
} from '../lib/careerGrades';

interface CareerSimulatorPanelProps {
  profile: EngineeringLevelProfile;
  currentStanding: CareerStanding;
  simulatedScores: SkillRatingsMap;
  simulatedStanding: CareerStanding;
  savingLevel: boolean;
  onChangeSimulatedScore: (skillId: CompetencyId, val: number) => void;
  onApplyPreset: (scores: SkillRatingsMap) => void;
  onReset: () => void;
  onApplyAsCalibration: (scores: SkillRatingsMap) => void;
  onFocusSkill: (skillId: CompetencyId) => void;
}

export const CareerSimulatorPanel: React.FC<CareerSimulatorPanelProps> = ({
  profile,
  currentStanding,
  simulatedScores,
  simulatedStanding,
  savingLevel,
  onChangeSimulatedScore,
  onApplyPreset,
  onReset,
  onApplyAsCalibration,
  onFocusSkill,
}) => {
  const projectedMap = profile.competencies.reduce((acc, c) => {
    acc[c.id] = c.projectedTrackLevel;
    return acc;
  }, {} as SkillRatingsMap);

  const applyGradePreset = (gid: SelectableGradeId) => {
    const g = CAREER_GRADES.find((item) => item.id === gid);
    if (!g) return;
    onApplyPreset({ ...g.targets });
  };

  const salaryDeltaK = simulatedStanding.salaryPointK - currentStanding.salaryPointK;
  const scoreDelta =
    Math.round((simulatedStanding.rawAverage - currentStanding.rawAverage) * 10) / 10;

  const bottleneckComp = simulatedStanding.bottleneckSkillId
    ? profile.competencies.find((c) => c.id === simulatedStanding.bottleneckSkillId)
    : null;

  return (
    <section className="surface-card ring-1 ring-emerald-500/20 dark:ring-emerald-400/20 overflow-hidden">
      {/* Header & Live Grade / Salary Comparison */}
      <div className="px-6 py-5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Симулятор «Что если»: двигайте навыки и смотрите рост грейда и ЗП (МСК / СПб, net)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Изумрудный контур на карте перестраивается в реальном времени. Данные профиля не меняются, пока вы не сохраните их.
          </p>
        </div>

        {/* Live Simulated Grade + Salary Output */}
        <div className="flex flex-wrap items-center gap-5 shrink-0">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Грейд в симуляторе</p>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
              {simulatedStanding.grade.label}
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                {simulatedStanding.rawAverage.toFixed(1)}/5
                {scoreDelta !== 0
                  ? ` (${scoreDelta > 0 ? '+' : ''}${scoreDelta.toFixed(1)})`
                  : ''}
              </span>
            </p>
          </div>

          <div className="pl-5 border-l border-slate-200 dark:border-slate-800">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Оценка вилки (net / мес)
            </p>
            <div className="flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                {simulatedStanding.salaryDisplay}
              </span>
              {salaryDeltaK > 0 && (
                <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <TrendingUp className="w-3.5 h-3.5" />+{salaryDeltaK}к ₽
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Presets Row */}
      <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-slate-400 mr-1">Сценарий:</span>
          <button
            type="button"
            onClick={onReset}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Как сейчас
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset(projectedMap)}
            className="px-2.5 py-1 rounded-md border border-violet-200 dark:border-violet-800 bg-violet-50/60 dark:bg-violet-950/40 text-violet-800 dark:text-violet-300 hover:bg-violet-100/70 dark:hover:bg-violet-900/50 transition-colors whitespace-nowrap"
          >
            После всего трека
          </button>
          <button
            type="button"
            onClick={() => applyGradePreset('intern')}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Стажёр
          </button>
          <button
            type="button"
            onClick={() => applyGradePreset('junior')}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Junior
          </button>
          <button
            type="button"
            onClick={() => applyGradePreset('junior_plus')}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Junior+
          </button>
          <button
            type="button"
            onClick={() => applyGradePreset('middle')}
            className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Middle
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Сбросить
          </button>
          <button
            type="button"
            disabled={savingLevel}
            onClick={() => onApplyAsCalibration(simulatedScores)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" />
            Сохранить как самооценку
          </button>
        </div>
      </div>

      {/* 8 Interactive Competency Sliders */}
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
        {profile.competencies.map((comp) => {
          const val = simulatedScores[comp.id] ?? comp.effectiveLevel;
          const diff = Math.round((val - comp.effectiveLevel) * 10) / 10;
          return (
            <div
              key={comp.id}
              onMouseEnter={() => onFocusSkill(comp.id)}
              className="space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <label
                  htmlFor={`sim-slider-${comp.id}`}
                  className="font-medium text-slate-800 dark:text-slate-200 truncate"
                >
                  {comp.shortLabel}
                </label>
                <span className="font-mono tabular-nums shrink-0">
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {val.toFixed(1)}
                  </strong>
                  {diff !== 0 && (
                    <span
                      className={`ml-1 text-[10.5px] ${
                        diff > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)}
                    </span>
                  )}
                </span>
              </div>
              <input
                id={`sim-slider-${comp.id}`}
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={val}
                onChange={(e) => {
                  onFocusSkill(comp.id);
                  onChangeSimulatedScore(comp.id, Number(e.target.value));
                }}
                className="w-full h-1.5 accent-emerald-600 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                <span>сейчас {comp.effectiveLevel.toFixed(1)}</span>
                <span>трек {comp.projectedTrackLevel.toFixed(1)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottleneck explanatory note if core RTL axes lag behind */}
      {simulatedStanding.bottleneckCapped && bottleneckComp && (
        <div className="px-5 py-2.5 bg-amber-50/70 dark:bg-amber-950/30 border-t border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
          Узкое горлышко: грейд ограничивается базовой RTL-осью{' '}
          <strong>{bottleneckComp.title}</strong> (
          <span className="font-mono tabular-nums">
            {(simulatedScores[bottleneckComp.id] ?? 0).toFixed(1)}/5
          </span>
          ) — подтяните её, чтобы разблокировать следующий зарплатный диапазон.
        </div>
      )}
    </section>
  );
};
