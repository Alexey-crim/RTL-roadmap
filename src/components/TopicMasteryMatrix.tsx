import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ShieldAlert,
  Target,
} from 'lucide-react';
import { CompetencyId, MergedRoadmapTask } from '../types/roadmap';
import { DrillCategory } from '../lib/interviewDrill';
import { EngineeringLevelProfile } from '../lib/levelAnalytics';
import {
  ReadinessBand,
  SkillInterviewDiagnostic,
  TopicDeepDiagnostic,
} from '../lib/topicDiagnostics';
import { formatHoursDecimal, formatIsoDateRu } from '../lib/csvParser';

interface TopicMasteryMatrixProps {
  topicDiagnostics: TopicDeepDiagnostic[];
  skillDiagnostics: Record<CompetencyId, SkillInterviewDiagnostic>;
  levelProfile: EngineeringLevelProfile;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenSectionInTable: (section: string) => void;
  onOpenDrillForCategory: (category: DrillCategory) => void;
  onFocusSkillOnAtlas?: (skillId: CompetencyId) => void;
}

type MatrixViewMode = 'topics' | 'skills';
type BandFilter = 'all' | ReadinessBand;
type SortMode = 'weakest' | 'order' | 'level';

function getChanceTextClass(chance: number): string {
  if (chance >= 70) return 'text-emerald-700 dark:text-emerald-400';
  if (chance >= 45) return 'text-amber-700 dark:text-amber-400';
  return 'text-red-700 dark:text-red-400';
}

function getChanceBarClass(chance: number): string {
  if (chance >= 70) return 'bg-emerald-600 dark:bg-emerald-500';
  if (chance >= 45) return 'bg-amber-500 dark:bg-amber-400';
  return 'bg-red-600 dark:bg-red-500';
}

function getBandShortText(band: ReadinessBand): { label: string; colorClass: string } {
  switch (band) {
    case 'solid':
      return { label: 'Уверенно', colorClass: 'text-emerald-700 dark:text-emerald-400' };
    case 'borderline':
      return { label: 'Погранично 50/50', colorClass: 'text-amber-700 dark:text-amber-400' };
    case 'at_risk':
      return { label: 'Зона риска', colorClass: 'text-red-700 dark:text-red-400' };
    case 'not_started':
      return { label: 'Не начато', colorClass: 'text-slate-500 dark:text-slate-400' };
  }
}

interface MiniEvidenceBarProps {
  label: string;
  valueText: string;
  pct: number;
  tone?: 'blue' | 'emerald' | 'amber' | 'violet';
}

const MiniEvidenceBar: React.FC<MiniEvidenceBarProps> = ({
  label,
  valueText,
  pct,
  tone = 'blue',
}) => {
  const fillClass =
    tone === 'emerald'
      ? 'bg-emerald-600 dark:bg-emerald-500'
      : tone === 'amber'
        ? 'bg-amber-500 dark:bg-amber-400'
        : tone === 'violet'
          ? 'bg-violet-600 dark:bg-violet-500'
          : 'bg-blue-700 dark:bg-blue-500';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
          {valueText}
        </span>
      </div>
      <div className="h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${fillClass}`}
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
};

export const TopicMasteryMatrix: React.FC<TopicMasteryMatrixProps> = ({
  topicDiagnostics,
  skillDiagnostics,
  levelProfile,
  onSelectTask,
  onOpenSectionInTable,
  onOpenDrillForCategory,
  onFocusSkillOnAtlas,
}) => {
  const [viewMode, setViewMode] = useState<MatrixViewMode>('topics');
  const [bandFilter, setBandFilter] = useState<BandFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('weakest');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const skillRows = useMemo(() => {
    return levelProfile.competencies.map((comp, idx) => {
      const diag = skillDiagnostics[comp.id];
      return { comp, diag, orderIdx: idx };
    });
  }, [levelProfile.competencies, skillDiagnostics]);

  // Summary counts for active view mode
  const bandCounts = useMemo(() => {
    const bands =
      viewMode === 'topics'
        ? topicDiagnostics.map((t) => t.bandForJunior)
        : skillRows.map((s) => s.diag.bandForJunior);

    return {
      total: bands.length,
      solid: bands.filter((b) => b === 'solid').length,
      borderline: bands.filter((b) => b === 'borderline').length,
      at_risk: bands.filter((b) => b === 'at_risk').length,
      not_started: bands.filter((b) => b === 'not_started').length,
    };
  }, [viewMode, topicDiagnostics, skillRows]);

  const filteredTopics = useMemo(() => {
    const base =
      bandFilter === 'all'
        ? topicDiagnostics
        : topicDiagnostics.filter((t) => t.bandForJunior === bandFilter);

    const copy = [...base];
    if (sortMode === 'weakest') {
      copy.sort((a, b) => a.passChanceJunior - b.passChanceJunior || a.stageOrder - b.stageOrder);
    } else if (sortMode === 'level') {
      copy.sort((a, b) => b.topicLevel - a.topicLevel || b.passChanceJunior - a.passChanceJunior);
    }
    return copy;
  }, [topicDiagnostics, bandFilter, sortMode]);

  const filteredSkills = useMemo(() => {
    const base =
      bandFilter === 'all'
        ? skillRows
        : skillRows.filter((s) => s.diag.bandForJunior === bandFilter);

    const copy = [...base];
    if (sortMode === 'weakest') {
      copy.sort((a, b) => a.diag.passChanceJunior - b.diag.passChanceJunior);
    } else if (sortMode === 'level') {
      copy.sort((a, b) => b.comp.effectiveLevel - a.comp.effectiveLevel);
    }
    return copy;
  }, [skillRows, bandFilter, sortMode]);

  const toggleBandFilter = (target: ReadinessBand) => {
    setBandFilter((prev) => (prev === target ? 'all' : target));
  };

  return (
    <section className="surface-card overflow-hidden">
      {/* Header + View Switcher */}
      <div className="p-6 border-b border-slate-200/75 dark:border-[#99F6E4]/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
            Детальный аудит шансов · доказательства из задач, приёмки 4/4, Hard/Expert и блица
          </p>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Честные шансы и уровень по каждой теме и навыку
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Нажмите на любую строку, чтобы увидеть точные причины процента, частые ловушки YADRO / Syntacore и следующий рычаг роста.
          </p>
        </div>

        {/* Mode Switcher: 14 Topics vs 8 Skills */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="segmented-rail">
            <button
              type="button"
              onClick={() => {
                setViewMode('topics');
                setExpandedKey(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                viewMode === 'topics'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              По {topicDiagnostics.length} темам CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('skills');
                setExpandedKey(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                viewMode === 'skills'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              По 8 навыкам
            </button>
          </div>
        </div>
      </div>

      {/* 4-Cell Interactive Readiness Band Strip (acts as live filter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200/75 dark:border-[#99F6E4]/[0.07] divide-y lg:divide-y-0 divide-x divide-slate-200/75 dark:divide-[#99F6E4]/[0.07]">
        <button
          type="button"
          onClick={() => toggleBandFilter('solid')}
          className={`px-4 py-3 text-left transition-colors ${
            bandFilter === 'solid'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/35'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
          }`}
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Уверенно на Junior (70%+)
          </p>
          <p className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
            {bandCounts.solid}
            <span className="text-xs font-normal text-slate-400"> / {bandCounts.total}</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleBandFilter('borderline')}
          className={`px-4 py-3 text-left transition-colors ${
            bandFilter === 'borderline'
              ? 'bg-amber-50/70 dark:bg-amber-950/35'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
          }`}
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Погранично (45–69%)
          </p>
          <p className="font-mono tabular-nums text-lg font-bold text-amber-700 dark:text-amber-400 mt-0.5">
            {bandCounts.borderline}
            <span className="text-xs font-normal text-slate-400"> / {bandCounts.total}</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleBandFilter('at_risk')}
          className={`px-4 py-3 text-left transition-colors ${
            bandFilter === 'at_risk'
              ? 'bg-red-50/70 dark:bg-red-950/35'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
          }`}
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Зона риска (&lt;45%)
          </p>
          <p className="font-mono tabular-nums text-lg font-bold text-red-700 dark:text-red-400 mt-0.5">
            {bandCounts.at_risk}
            <span className="text-xs font-normal text-slate-400"> / {bandCounts.total}</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleBandFilter('not_started')}
          className={`px-4 py-3 text-left transition-colors ${
            bandFilter === 'not_started'
              ? 'bg-slate-100 dark:bg-slate-800/70'
              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
          }`}
        >
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Ещё не начато</p>
          <p className="font-mono tabular-nums text-lg font-bold text-slate-700 dark:text-slate-300 mt-0.5">
            {bandCounts.not_started}
            <span className="text-xs font-normal text-slate-400"> / {bandCounts.total}</span>
          </p>
        </button>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400 mr-1">Фильтр:</span>
          {(
            [
              { id: 'all', label: 'Все' },
              { id: 'at_risk', label: 'Риск' },
              { id: 'borderline', label: '50/50' },
              { id: 'solid', label: 'Уверенно' },
              { id: 'not_started', label: 'Не начато' },
            ] as { id: BandFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setBandFilter(f.id)}
              className={`px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                bandFilter === f.id
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400 mr-1">Сортировка:</span>
          {(
            [
              { id: 'weakest', label: 'Сначала слабые шансы' },
              { id: 'order', label: 'По порядку плана' },
              { id: 'level', label: 'По уровню' },
            ] as { id: SortMode; label: string }[]
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSortMode(s.id)}
              className={`px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                sortMode === s.id
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Rows List */}
      {viewMode === 'topics' ? (
        filteredTopics.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            В выбранной категории риска нет тем.{' '}
            <button
              type="button"
              onClick={() => setBandFilter('all')}
              className="text-blue-700 dark:text-blue-400 font-medium hover:underline"
            >
              Показать все темы
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredTopics.map((topic) => {
              const rowKey = `topic:${topic.section}`;
              const isExpanded = expandedKey === rowKey;
              const bandMeta = getBandShortText(topic.bandForJunior);
              const drillPct =
                topic.drillTotal > 0 ? Math.round((topic.drillKnown / topic.drillTotal) * 100) : 0;
              const hardPct =
                topic.hardExpertTotal > 0
                  ? Math.round((topic.hardExpertDone / topic.hardExpertTotal) * 100)
                  : topic.completionPct;

              return (
                <div key={topic.section} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isExpanded ? null : rowKey)}
                    className={`w-full px-5 py-3.5 text-left grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center transition-colors ${
                      isExpanded
                        ? 'bg-blue-50/40 dark:bg-blue-950/20'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/35'
                    }`}
                  >
                    {/* Col 1-4: Topic Title, Stage, Frequency, Level */}
                    <div className="lg:col-span-4 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {topic.section}
                        </span>
                        <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                          {topic.topicLevel.toFixed(1)}/5
                        </span>
                        <span className={`text-[11px] font-medium ${bandMeta.colorClass}`}>
                          · {topic.topicGradeLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {topic.competencyShortLabel} · {topic.interviewFrequency}
                      </p>
                    </div>

                    {/* Col 5-8: Pass Chances (Intern / Junior / Jun+) + Junior Readiness Bar */}
                    <div className="lg:col-span-4 space-y-1.5 min-w-0">
                      <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
                        <div>
                          <span className="text-[10.5px] text-slate-400 dark:text-slate-500 block font-sans">
                            Стажёр
                          </span>
                          <span className={`font-semibold ${getChanceTextClass(topic.passChanceIntern)}`}>
                            {topic.passChanceIntern}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[10.5px] text-slate-400 dark:text-slate-500 block font-sans">
                            Junior
                          </span>
                          <span className={`font-bold ${getChanceTextClass(topic.passChanceJunior)}`}>
                            {topic.passChanceJunior}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[10.5px] text-slate-400 dark:text-slate-500 block font-sans">
                            Junior+
                          </span>
                          <span className={`font-semibold ${getChanceTextClass(topic.passChanceJuniorPlus)}`}>
                            {topic.passChanceJuniorPlus}%
                          </span>
                        </div>
                      </div>
                      <div className="relative h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-violet-500/20 dark:bg-violet-400/25 rounded-full"
                          style={{ width: `${topic.projectedJuniorAfterTopic}%` }}
                          title={`После закрытия темы шанс на Junior: ~${topic.projectedJuniorAfterTopic}%`}
                        />
                        <div
                          className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ${getChanceBarClass(topic.passChanceJunior)}`}
                          style={{ width: `${topic.passChanceJunior}%` }}
                        />
                      </div>
                    </div>

                    {/* Col 9-12: Proof Metrics + Expand Caret */}
                    <div className="lg:col-span-4 flex items-center justify-between lg:justify-end gap-3">
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 text-left lg:text-right leading-relaxed">
                        <div>
                          Задачи: <strong className="text-slate-800 dark:text-slate-200">{topic.completedTasks}/{topic.totalTasks}</strong>
                          {' · '}
                          4/4: <strong className="text-slate-800 dark:text-slate-200">{topic.verified4of4Pct}%</strong>
                        </div>
                        <div>
                          Hard/Exp: <strong className="text-slate-800 dark:text-slate-200">{topic.hardExpertDone}/{topic.hardExpertTotal}</strong>
                          {' · '}
                          Блиц: <strong className="text-slate-800 dark:text-slate-200">{topic.drillKnown}/{topic.drillTotal}</strong>
                          {topic.reviewCount > 0 && (
                            <span className="text-amber-700 dark:text-amber-400">
                              {' · '}повтор {topic.reviewCount}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-slate-400 shrink-0">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </div>
                  </button>

                  {/* Expanded Deep Diagnostic Panel */}
                  {isExpanded && (
                    <div className="px-5 py-4 bg-slate-50/75 dark:bg-slate-900/50 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Left Column: Interview Focus, Blocker, Fail Trap */}
                      <div className="lg:col-span-7 space-y-3 text-xs">
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                            Что проверяют на собесе по «{topic.section}»
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            {topic.interviewFocus}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <p className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            Почему сейчас такой шанс (честный блокер)
                          </p>
                          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                            {topic.honestBlocker}
                          </p>
                        </div>

                        <div className="space-y-1">
                          <p className="font-semibold text-red-700 dark:text-red-400 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            На чём чаще всего срезают в YADRO / Syntacore
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            {topic.commonFailTrap}
                          </p>
                        </div>

                        <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-1">
                          Этап: {topic.stage} · Объём темы: {formatHoursDecimal(topic.totalMinutes)} (пройдено{' '}
                          {formatHoursDecimal(topic.completedMinutes)}) · Потолок темы в плане: {topic.topicCap.toFixed(1)}/5.0 → шанс на Junior: ~
                          {topic.projectedJuniorAfterTopic}%
                        </p>
                      </div>

                      {/* Right Column: 5 Evidence Bars + Concrete Actions */}
                      <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                          <MiniEvidenceBar
                            label="Закрыто задач темы"
                            valueText={`${topic.completedTasks}/${topic.totalTasks} (${topic.completionPct}%)`}
                            pct={topic.completionPct}
                            tone="blue"
                          />
                          <MiniEvidenceBar
                            label="Честная приёмка 4/4 (Verilator/Yosys/волны)"
                            valueText={`${topic.verified4of4Count}/${topic.completedTasks} (${topic.verified4of4Pct}%)`}
                            pct={topic.verified4of4Pct}
                            tone="emerald"
                          />
                          <MiniEvidenceBar
                            label="Сложные задачи Hard / Expert"
                            valueText={
                              topic.hardExpertTotal > 0
                                ? `${topic.hardExpertDone}/${topic.hardExpertTotal}`
                                : 'нет в теме'
                            }
                            pct={hardPct}
                            tone="amber"
                          />
                          <MiniEvidenceBar
                            label="Личные инженерные заметки"
                            valueText={`${topic.notesCount}/${topic.completedTasks} (${topic.notesPct}%)`}
                            pct={topic.notesPct}
                            tone="blue"
                          />
                          <MiniEvidenceBar
                            label={`Устный блиц «${topic.drillCategory}»`}
                            valueText={`${topic.drillKnown}/${topic.drillTotal} уверенно`}
                            pct={drillPct}
                            tone="violet"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                          {topic.nextPriorityTask && (
                            <button
                              type="button"
                              onClick={() => onSelectTask(topic.nextPriorityTask!)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors"
                            >
                              Следующая:{' '}
                              {topic.nextPriorityTask.code
                                ? topic.nextPriorityTask.code
                                : topic.nextPriorityTask.cleanTitle.slice(0, 22)}
                              {topic.nextPriorityTask.effectiveIsoDate && (
                                <span className="font-mono text-[10.5px] opacity-85">
                                  ({formatIsoDateRu(topic.nextPriorityTask.effectiveIsoDate)})
                                </span>
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onOpenDrillForCategory(topic.drillCategory)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                          >
                            <Brain className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                            Блиц: {topic.drillCategory}
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenSectionInTable(topic.section)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap ml-auto"
                          >
                            Все задачи
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : filteredSkills.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          В выбранной категории риска нет навыков.{' '}
          <button
            type="button"
            onClick={() => setBandFilter('all')}
            className="text-blue-700 dark:text-blue-400 font-medium hover:underline"
          >
            Показать все 8 навыков
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filteredSkills.map(({ comp, diag }) => {
            const rowKey = `skill:${comp.id}`;
            const isExpanded = expandedKey === rowKey;
            const bandMeta = getBandShortText(diag.bandForJunior);
            const completionPct =
              comp.totalTasks > 0 ? Math.round((comp.completedTasks / comp.totalTasks) * 100) : 0;
            const drillPct =
              diag.drillTotal > 0 ? Math.round((diag.drillKnown / diag.drillTotal) * 100) : 0;
            const hardPct =
              diag.hardExpertTotal > 0
                ? Math.round((diag.hardExpertDone / diag.hardExpertTotal) * 100)
                : completionPct;

            return (
              <div key={comp.id} className="transition-colors">
                <button
                  type="button"
                  onClick={() => setExpandedKey(isExpanded ? null : rowKey)}
                  className={`w-full px-5 py-3.5 text-left grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center transition-colors ${
                    isExpanded
                      ? 'bg-blue-50/40 dark:bg-blue-950/20'
                      : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/35'
                  }`}
                >
                  {/* Col 1-4: Skill Title & Weight */}
                  <div className="lg:col-span-4 min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {comp.title}
                      </span>
                      <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {comp.effectiveLevel.toFixed(1)}/5
                      </span>
                      <span className={`text-[11px] font-medium ${bandMeta.colorClass}`}>
                        · {bandMeta.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Вес на собесе: {diag.interviewWeight} · {comp.sections.join(', ')}
                    </p>
                  </div>

                  {/* Col 5-8: Pass Chances */}
                  <div className="lg:col-span-4 space-y-1.5 min-w-0">
                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-xs">
                      <div>
                        <span className="text-[10.5px] text-slate-400 dark:text-slate-500 block font-sans">
                          Стажёр
                        </span>
                        <span className={`font-semibold ${getChanceTextClass(diag.passChanceIntern)}`}>
                          {diag.passChanceIntern}%
                        </span>
                      </div>
                      <div>
                        <span className="text-[10.5px] text-slate-400 dark:text-slate-500 block font-sans">
                          Junior
                        </span>
                        <span className={`font-bold ${getChanceTextClass(diag.passChanceJunior)}`}>
                          {diag.passChanceJunior}%
                        </span>
                      </div>
                      <div>
                        <span className="text-[10.5px] text-slate-400 dark:text-slate-500 block font-sans">
                          Junior+
                        </span>
                        <span className={`font-semibold ${getChanceTextClass(diag.passChanceJuniorPlus)}`}>
                          {diag.passChanceJuniorPlus}%
                        </span>
                      </div>
                    </div>
                    <div className="relative h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 bg-violet-500/20 dark:bg-violet-400/25 rounded-full"
                        style={{ width: `${diag.projectedJuniorChanceAfterTrack}%` }}
                      />
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ${getChanceBarClass(diag.passChanceJunior)}`}
                        style={{ width: `${diag.passChanceJunior}%` }}
                      />
                    </div>
                  </div>

                  {/* Col 9-12: Proof Metrics + Caret */}
                  <div className="lg:col-span-4 flex items-center justify-between lg:justify-end gap-3">
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 text-left lg:text-right leading-relaxed">
                      <div>
                        Практика: <strong className="text-slate-800 dark:text-slate-200">{comp.autoLevel.toFixed(1)}</strong>
                        {' · '}
                        4/4: <strong className="text-slate-800 dark:text-slate-200">{diag.verified4of4Pct}%</strong>
                      </div>
                      <div>
                        Hard/Exp: <strong className="text-slate-800 dark:text-slate-200">{diag.hardExpertDone}/{diag.hardExpertTotal}</strong>
                        {' · '}
                        Блиц: <strong className="text-slate-800 dark:text-slate-200">{diag.drillKnown}/{diag.drillTotal}</strong>
                      </div>
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-5 py-4 bg-slate-50/75 dark:bg-slate-900/50 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-7 space-y-3 text-xs">
                      <div className="space-y-1.5">
                        <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                          Типовые проверки по навыку в YADRO / Syntacore
                        </p>
                        <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc pl-4">
                          {diag.typicalInterviewChecks.map((check, i) => (
                            <li key={i} className="leading-relaxed">
                              {check}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          Честный блокер сейчас
                        </p>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                          {diag.honestBlocker}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <p className="font-semibold text-red-700 dark:text-red-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          Частая причина провала
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {diag.commonFailReason}
                        </p>
                      </div>

                      <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                        {diag.nextActionBoostHint}
                      </p>
                    </div>

                    <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <MiniEvidenceBar
                          label="Закрыто задач по навыку"
                          valueText={`${comp.completedTasks}/${comp.totalTasks} (${completionPct}%)`}
                          pct={completionPct}
                          tone="blue"
                        />
                        <MiniEvidenceBar
                          label="Честная приёмка 4/4"
                          valueText={`${diag.verified4of4Pct}%`}
                          pct={diag.verified4of4Pct}
                          tone="emerald"
                        />
                        <MiniEvidenceBar
                          label="Сложные задачи Hard / Expert"
                          valueText={`${diag.hardExpertDone}/${diag.hardExpertTotal}`}
                          pct={hardPct}
                          tone="amber"
                        />
                        <MiniEvidenceBar
                          label="Конспекты по закрытым задачам"
                          valueText={`${diag.notesPct}%`}
                          pct={diag.notesPct}
                          tone="blue"
                        />
                        <MiniEvidenceBar
                          label={`Блиц «${diag.drillCategory}»`}
                          valueText={`${diag.drillKnown}/${diag.drillTotal} уверенно`}
                          pct={drillPct}
                          tone="violet"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        {comp.recommendedTasks[0] && (
                          <button
                            type="button"
                            onClick={() => onSelectTask(comp.recommendedTasks[0])}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors"
                          >
                            Следующая задача
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenDrillForCategory(diag.drillCategory)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
                        >
                          <Brain className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                          Блиц
                        </button>
                        {onFocusSkillOnAtlas && (
                          <button
                            type="button"
                            onClick={() => onFocusSkillOnAtlas(comp.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap ml-auto"
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            На карте
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
