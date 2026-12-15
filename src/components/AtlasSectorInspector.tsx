import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Circle,
  Plus,
  Target,
} from 'lucide-react';
import { MergedRoadmapTask, SkillRatingsMap } from '../types/roadmap';
import { EngineeringLevelProfile } from '../lib/levelAnalytics';
import {
  BoostPackStatus,
  CAREER_GRADES,
  evaluateTargetGradeReadiness,
  GRADE_SKILL_REQUIREMENTS,
  MarketBoostPackId,
  SelectableGradeId,
} from '../lib/careerGrades';
import { DrillCategory } from '../lib/interviewDrill';
import { SkillInterviewDiagnostic } from '../lib/topicDiagnostics';
import { formatDuration, formatHoursDecimal, formatIsoDateRu } from '../lib/csvParser';
import { AtlasSelection } from './CompetencyAtlasMap';

interface AtlasSectorInspectorProps {
  profile: EngineeringLevelProfile;
  selection: AtlasSelection;
  onSelect: (sel: AtlasSelection) => void;
  targetGradeId: SelectableGradeId;
  simulatorActive: boolean;
  simulatedScores: SkillRatingsMap;
  boostStatuses: BoostPackStatus[];
  addingBoostId: MarketBoostPackId | null;
  skillDiagnostic?: SkillInterviewDiagnostic;
  onAddBoostPack: (packId: MarketBoostPackId) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenSectionInTable: (section: string) => void;
  onOpenDrillForCategory: (category: DrillCategory) => void;
}

export const AtlasSectorInspector: React.FC<AtlasSectorInspectorProps> = ({
  profile,
  selection,
  onSelect,
  targetGradeId,
  simulatorActive,
  simulatedScores,
  boostStatuses,
  addingBoostId,
  skillDiagnostic,
  onAddBoostPack,
  onSelectTask,
  onOpenSectionInTable,
  onOpenDrillForCategory,
}) => {
  const targetGrade =
    CAREER_GRADES.find((g) => g.id === targetGradeId) ?? CAREER_GRADES[2];

  const activeScores = simulatorActive ? simulatedScores : profile.skillScoresMap;
  const targetReadiness = evaluateTargetGradeReadiness(activeScores, targetGradeId);

  // Market Boost Pack Inspector Mode (SDC & STA / Python & Tcl)
  if (selection.kind === 'boost') {
    const status =
      boostStatuses.find((b) => b.pack.id === selection.id) ?? boostStatuses[0];
    const pack = status.pack;
    const totalMinutes = pack.tasks.reduce((s, t) => s + t.minutes, 0);
    const isAdding = addingBoostId === pack.id;

    return (
      <div className="surface-card p-6 flex flex-col justify-between gap-4 h-full">
        <div className="space-y-4">
          {/* Header */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                Модуль рыночного усиления · {pack.targetGrades}
              </span>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {pack.tasks.length} задачи · {formatHoursDecimal(totalMinutes)}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {pack.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {pack.whyImportant}
            </p>
          </div>

          {/* Value callout strip */}
          <div className="py-2.5 px-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-300">{pack.salaryImpactHint}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
              {status.isFullyAdded
                ? `Выполнено ${status.completedCount}/${status.totalCount}`
                : `Добавлено ${status.addedCount}/${status.totalCount}`}
            </span>
          </div>

          {/* 4 Tasks preview / interactive list */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Состав пакета практических задач
            </p>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {pack.tasks.map((bp) => {
                const existing = status.existingTasks.find((t) => t.id === bp.id);
                const content = (
                  <div className="flex items-start justify-between gap-3 py-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {existing?.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : existing ? (
                        <Circle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      ) : (
                        <Plus className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-medium leading-snug ${
                            existing?.done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {bp.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {bp.roadmapNote}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      {bp.minutes}м · {bp.difficulty}
                    </span>
                  </div>
                );

                if (existing) {
                  return (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => onSelectTask(existing)}
                      className="w-full text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors -mx-1 px-1 rounded"
                    >
                      {content}
                    </button>
                  );
                }
                return <div key={bp.id}>{content}</div>;
              })}
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          {!status.isFullyAdded ? (
            <button
              type="button"
              disabled={isAdding}
              onClick={() => onAddBoostPack(pack.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {isAdding
                ? 'Добавляем в план...'
                : `Добавить ${status.missingBlueprints.length} задачи в план`}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              Все задачи пакета добавлены в ваш роадмап
            </span>
          )}

          <button
            type="button"
            onClick={() => onOpenSectionInTable(pack.tasks[0].section)}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Открыть в таблице
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // Competency Sector Inspector Mode
  const comp =
    profile.competencies.find((c) => c.id === selection.id) ?? profile.competencies[0];
  const requiredForGrade = targetGrade.targets[comp.id];
  const currentScore = simulatorActive
    ? simulatedScores[comp.id] ?? comp.effectiveLevel
    : comp.effectiveLevel;
  const deficitToGrade = Math.max(0, Math.round((requiredForGrade - currentScore) * 10) / 10);
  const meetsGrade = deficitToGrade <= 0.05;
  const requirementText = GRADE_SKILL_REQUIREMENTS[comp.id][targetGradeId];

  const currentPct = Math.round((currentScore / 5) * 100);
  const projectedPct = Math.round((comp.projectedTrackLevel / 5) * 100);
  const targetPct = Math.round((requiredForGrade / 5) * 100);

  return (
    <div className="surface-card p-6 flex flex-col justify-between gap-4 h-full">
      <div className="space-y-4">
        {/* Sector Header */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Сектор карты · {comp.sections.join(' · ')}
            </span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                meetsGrade
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {meetsGrade
                ? `Порог ${targetGrade.shortLabel} закрыт`
                : `До ${targetGrade.shortLabel}: +${deficitToGrade.toFixed(1)}`}
            </span>
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {comp.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {comp.description}
          </p>
        </div>

        {/* Numeric Comparison Strip + Precision 0..5 Ruler */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden text-center">
            <div className="py-2 px-2">
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                {simulatorActive ? 'Симулятор' : 'Сейчас'}
              </p>
              <p
                className={`font-mono tabular-nums text-sm font-bold ${
                  simulatorActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-blue-700 dark:text-blue-400'
                }`}
              >
                {currentScore.toFixed(1)}
              </p>
            </div>
            <div className="py-2 px-2">
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Порог {targetGrade.shortLabel}
              </p>
              <p className="font-mono tabular-nums text-sm font-bold text-amber-700 dark:text-amber-400">
                {requiredForGrade.toFixed(1)}
              </p>
            </div>
            <div className="py-2 px-2">
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">После трека</p>
              <p className="font-mono tabular-nums text-sm font-bold text-violet-700 dark:text-violet-400">
                {comp.projectedTrackLevel.toFixed(1)}
              </p>
            </div>
          </div>

          {/* Layered 0..5 Progress Bar with Target Grade Marker */}
          <div className="space-y-1">
            <div className="relative h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-visible">
              <div
                className="absolute inset-y-0 left-0 bg-violet-500/20 dark:bg-violet-400/22 rounded-full transition-[width] duration-200"
                style={{ width: `${projectedPct}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-200 ${
                  simulatorActive
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-blue-700 dark:bg-blue-500'
                }`}
                style={{ width: `${currentPct}%` }}
              />
              {/* Target Grade Benchmark Tick */}
              <div
                className="absolute -top-1 -bottom-1 w-0.5 bg-amber-600 dark:bg-amber-400"
                style={{ left: `${targetPct}%` }}
                title={`Порог ${targetGrade.label}: ${requiredForGrade.toFixed(1)}`}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>
                Практика: {comp.autoLevel.toFixed(1)}/5 · База: {comp.selfLevel}/5
              </span>
              <span>
                Закрыто задач: {comp.completedTasks}/{comp.totalTasks}
              </span>
            </div>
          </div>
        </div>

        {/* YADRO / Syntacore Concrete Grade Requirement */}
        <div className="py-3 px-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              Требования YADRO / Syntacore · {targetGrade.shortLabel}
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              {targetGrade.salaryLabel}
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {requirementText}
          </p>
        </div>

        {/* Honest Per-Skill Interview Pass Odds & Proof */}
        {skillDiagnostic && (
          <div className="py-3 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                Шанс пройти вопросы по навыку
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                после трека Jun: ~{skillDiagnostic.projectedJuniorChanceAfterTrack}%
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 text-center">
              <div className="px-1">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Стажёр</p>
                <p
                  className={`font-mono tabular-nums text-sm font-bold ${
                    skillDiagnostic.passChanceIntern >= 70
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : skillDiagnostic.passChanceIntern >= 45
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {skillDiagnostic.passChanceIntern}%
                </p>
              </div>
              <div className="px-1">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Junior</p>
                <p
                  className={`font-mono tabular-nums text-sm font-bold ${
                    skillDiagnostic.passChanceJunior >= 70
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : skillDiagnostic.passChanceJunior >= 45
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {skillDiagnostic.passChanceJunior}%
                </p>
              </div>
              <div className="px-1">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400">Junior+</p>
                <p
                  className={`font-mono tabular-nums text-sm font-bold ${
                    skillDiagnostic.passChanceJuniorPlus >= 70
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : skillDiagnostic.passChanceJuniorPlus >= 45
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {skillDiagnostic.passChanceJuniorPlus}%
                </p>
              </div>
            </div>

            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              4/4: {skillDiagnostic.verified4of4Pct}% · Hard/Exp: {skillDiagnostic.hardExpertDone}/
              {skillDiagnostic.hardExpertTotal} · Блиц: {skillDiagnostic.drillKnown}/
              {skillDiagnostic.drillTotal}
              {skillDiagnostic.reviewBacklogCount > 0
                ? ` · Повтор: ${skillDiagnostic.reviewBacklogCount}`
                : ''}
            </p>

            <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-800 dark:text-slate-200">На чём срезают:</strong>{' '}
                {skillDiagnostic.commonFailReason}
              </span>
            </p>

            <div className="pt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Вес: {skillDiagnostic.interviewWeight}
              </span>
              <button
                type="button"
                onClick={() => onOpenDrillForCategory(skillDiagnostic.drillCategory)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/50 hover:bg-violet-100 dark:hover:bg-violet-950/80 transition-colors whitespace-nowrap shrink-0"
              >
                <Brain className="w-3.5 h-3.5" />
                Блиц: {skillDiagnostic.drillCategory}
              </button>
            </div>
          </div>
        )}

        {/* Next Recommended CSV Tasks */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Ближайшие задачи из плана для роста этого сектора
            </p>
            {comp.tasksNeededForNext > 0 && (
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                ~{comp.tasksNeededForNext} зад. ({formatDuration(comp.minutesNeededForNext)}) до{' '}
                {comp.nextTargetLevel}.0
              </span>
            )}
          </div>

          {comp.recommendedTasks.length > 0 ? (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {comp.recommendedTasks.slice(0, 3).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <span className="text-xs text-slate-800 dark:text-slate-200 truncate">
                    {task.code && (
                      <span className="font-mono text-blue-700 dark:text-blue-400 mr-1.5">
                        {task.code}
                      </span>
                    )}
                    {task.cleanTitle}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                    {task.effectiveIsoDate ? formatIsoDateRu(task.effectiveIsoDate) : ''} ·{' '}
                    {task.minutes}м · {task.difficulty}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-emerald-700 dark:text-emerald-400 py-2">
              Все задачи этого сектора в текущем треке закрыты.
            </p>
          )}
        </div>
      </div>

      {/* Footer: Grade Readiness Summary + Jump to Bottlenecks / Table */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 dark:text-slate-300">
            Готовность к <strong>{targetGrade.shortLabel}</strong>:{' '}
            <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
              {targetReadiness.readinessPercent}%
            </span>
            {' · '}
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              закрыто {targetReadiness.passedAxesCount}/{targetReadiness.totalAxesCount} осей
            </span>
          </span>

          <button
            type="button"
            onClick={() => onOpenSectionInTable(comp.primarySection)}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Все задачи ({comp.primarySection})
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Quick bottleneck jump buttons */}
        {targetReadiness.blockingAxes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400 dark:text-slate-500">Держат грейд:</span>
            {targetReadiness.blockingAxes.slice(0, 3).map((b) => {
              const bComp = profile.competencies.find((c) => c.id === b.id);
              if (!bComp) return null;
              const isCur = selection.kind === 'skill' && selection.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelect({ kind: 'skill', id: b.id })}
                  className={`px-2 py-0.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                    isCur
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {bComp.shortLabel}{' '}
                  <span className="font-mono tabular-nums opacity-80">
                    −{b.deficit.toFixed(1)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
