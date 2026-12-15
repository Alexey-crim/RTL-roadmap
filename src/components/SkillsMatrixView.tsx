import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Gauge,
  Layers,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CompetencyId,
  LevelSnapshotRecord,
  MergedRoadmapTask,
  SkillRatingsMap,
  TrackPreference,
} from '../types/roadmap';
import {
  buildLevelHistorySeries,
  EngineeringLevelProfile,
} from '../lib/levelAnalytics';
import {
  CAREER_GRADES,
  computeBoostPackStatuses,
  evaluateCareerStanding,
  evaluateTargetGradeReadiness,
  MarketBoostPackId,
  SELECTABLE_GRADE_IDS,
  SelectableGradeId,
} from '../lib/careerGrades';
import { DrillCategory } from '../lib/interviewDrill';
import {
  SkillInterviewDiagnostic,
  TopicDeepDiagnostic,
} from '../lib/topicDiagnostics';
import { formatHoursDecimal } from '../lib/csvParser';
import { AtlasSelection, CompetencyAtlasMap } from './CompetencyAtlasMap';
import { AtlasSectorInspector } from './AtlasSectorInspector';
import { CareerAccumulationBar } from './CareerAccumulationBar';
import { CareerSimulatorPanel } from './CareerSimulatorPanel';
import { LevelHistoryChart } from './LevelHistoryChart';
import { TopicMasteryMatrix } from './TopicMasteryMatrix';

interface SkillsMatrixViewProps {
  allTasks: MergedRoadmapTask[];
  levelProfile: EngineeringLevelProfile;
  skillDiagnostics: Record<CompetencyId, SkillInterviewDiagnostic>;
  topicDiagnostics: TopicDeepDiagnostic[];
  levelSnapshots: LevelSnapshotRecord[];
  isCalibrated: boolean;
  todayIso: string;
  selectedTrack: TrackPreference;
  savingLevel: boolean;
  addingBoostId: MarketBoostPackId | null;
  onChangeTrack: (track: TrackPreference) => void;
  onOpenSectionInTable: (section: string) => void;
  onSelectTask: (task: MergedRoadmapTask) => void;
  onOpenCalibration: () => void;
  onUpdateSkillRating: (skillId: CompetencyId, level: number) => void;
  onApplySimulatedRatings: (ratings: SkillRatingsMap) => void;
  onRecordSnapshot: () => void;
  onAddBoostPack: (packId: MarketBoostPackId) => void;
  onOpenMarketView: () => void;
  onOpenDrillForCategory: (category: DrillCategory) => void;
}

type SkillsWorkspaceTab = 'atlas' | 'topics' | 'grades';

export const SkillsMatrixView: React.FC<SkillsMatrixViewProps> = ({
  allTasks,
  levelProfile,
  skillDiagnostics,
  topicDiagnostics,
  levelSnapshots,
  isCalibrated,
  todayIso,
  selectedTrack,
  savingLevel,
  addingBoostId,
  onChangeTrack,
  onOpenSectionInTable,
  onSelectTask,
  onOpenCalibration,
  onUpdateSkillRating,
  onApplySimulatedRatings,
  onRecordSnapshot,
  onAddBoostPack,
  onOpenMarketView,
  onOpenDrillForCategory,
}) => {
  const atlasSectionRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<SkillsWorkspaceTab>('atlas');
  const [selection, setSelection] = useState<AtlasSelection>({
    kind: 'skill',
    id: levelProfile.weakest?.id ?? 'digital_timing',
  });
  const [targetGradeId, setTargetGradeId] = useState<SelectableGradeId>('junior');
  const [simulatorActive, setSimulatorActive] = useState(false);
  const [simulatedScores, setSimulatedScores] = useState<SkillRatingsMap>(
    () => ({ ...levelProfile.skillScoresMap })
  );

  useEffect(() => {
    if (!simulatorActive) {
      setSimulatedScores({ ...levelProfile.skillScoresMap });
    }
  }, [levelProfile.skillScoresMap, simulatorActive]);

  const historySeries = useMemo(
    () => buildLevelHistorySeries(levelSnapshots, levelProfile, todayIso),
    [levelSnapshots, levelProfile, todayIso]
  );

  const boostStatuses = useMemo(() => computeBoostPackStatuses(allTasks), [allTasks]);

  const completedBoostBonus = useMemo(() => {
    const total = boostStatuses.reduce((s, b) => s + b.totalCount, 0);
    const done = boostStatuses.reduce((s, b) => s + b.completedCount, 0);
    return total > 0 ? (done / total) * 0.16 : 0;
  }, [boostStatuses]);

  const projectedScoresMap = useMemo(() => {
    return levelProfile.competencies.reduce((acc, c) => {
      acc[c.id] = c.projectedTrackLevel;
      return acc;
    }, {} as SkillRatingsMap);
  }, [levelProfile.competencies]);

  const currentStanding = useMemo(
    () => evaluateCareerStanding(levelProfile.skillScoresMap, completedBoostBonus),
    [levelProfile.skillScoresMap, completedBoostBonus]
  );

  const projectedStanding = useMemo(
    () => evaluateCareerStanding(projectedScoresMap, 0),
    [projectedScoresMap]
  );

  const simulatedStanding = useMemo(
    () => evaluateCareerStanding(simulatedScores, completedBoostBonus),
    [simulatedScores, completedBoostBonus]
  );

  const targetReadiness = useMemo(
    () =>
      evaluateTargetGradeReadiness(
        simulatorActive ? simulatedScores : levelProfile.skillScoresMap,
        targetGradeId
      ),
    [simulatorActive, simulatedScores, levelProfile.skillScoresMap, targetGradeId]
  );

  const branchComparison = useMemo(() => {
    const cpuTasks = allTasks.filter((t) => t.branch === 'Ветка А: CPU (RISC-V)');
    const asicTasks = allTasks.filter((t) => t.branch === 'Ветка Б: ASIC (GDSII)');
    const sumMin = (arr: MergedRoadmapTask[]) => arr.reduce((s, x) => s + x.minutes, 0);
    const doneCnt = (arr: MergedRoadmapTask[]) => arr.filter((x) => x.done).length;

    return {
      cpu: {
        total: cpuTasks.length,
        done: doneCnt(cpuTasks),
        minutes: sumMin(cpuTasks),
        focus:
          '5-ступенчатый конвейер RV32I, Hazard/Forwarding Unit, Direct-Mapped I-Cache, BHT, CSR, riscv-tests и bare-metal C прошивка.',
      },
      asic: {
        total: asicTasks.length,
        done: doneCnt(asicTasks),
        minutes: sumMin(asicTasks),
        focus:
          'Power/Clock Gating (ICG), Isolation/Level Shifters, Elmore Delay, JTAG/DFT/MBIST, OpenLane 2 (Sky130) RTL-to-GDSII, STA и KLayout.',
      },
    };
  }, [allTasks]);

  const activeSkillIdForChart: CompetencyId | null =
    selection.kind === 'skill' ? selection.id : null;

  const atRiskTopicsCount = useMemo(
    () => topicDiagnostics.filter((t) => t.bandForJunior === 'at_risk').length,
    [topicDiagnostics]
  );

  const handleToggleSimulator = () => {
    setSimulatorActive((prev) => {
      if (!prev) {
        setSimulatedScores({ ...levelProfile.skillScoresMap });
      }
      return !prev;
    });
  };

  return (
    <div className="space-y-8">
      {/* Harmonized Header + Career Accumulation Bar + Workspace Tab Switcher */}
      <section className="surface-card overflow-hidden">
        <div className="h-[2px] w-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] opacity-85" />
        <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 min-w-0">
            <p className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">
              Москва и СПб · YADRO / Syntacore (net на руки · 2025–2026)
            </p>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white text-balance">
              Уровень, грейды и шансы на собесе
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Сейчас:{' '}
              <strong className="text-slate-900 dark:text-white">{currentStanding.grade.label}</strong>
              {' · '}
              <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                {currentStanding.salaryDisplay}
              </span>
              {' → '}
              После трека:{' '}
              <strong className="text-violet-700 dark:text-violet-400">
                {projectedStanding.grade.shortLabel} ({projectedStanding.salaryDisplay})
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <div className="text-left lg:text-right">
              <div className="font-mono tabular-nums text-3xl font-bold text-blue-700 dark:text-blue-400 leading-none">
                {levelProfile.overallLevel.toFixed(1)}
                <span className="text-base font-normal text-slate-400"> / 5.0</span>
              </div>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                практика {levelProfile.autoOverallLevel.toFixed(1)} · к {targetReadiness.grade.shortLabel}:{' '}
                {targetReadiness.readinessPercent}%
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenCalibration}
              className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] shadow-[0_2px_10px_rgba(13,148,136,0.24)] transition-colors whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isCalibrated ? 'Калибровка' : 'Задать старт'}
            </button>
          </div>
        </div>

        {/* Main Career Accumulation Bar (Старт -> Стажёр -> Junior -> Junior+ -> Middle -> Senior) */}
        <CareerAccumulationBar
          currentStanding={currentStanding}
          projectedStanding={projectedStanding}
          simulatedStanding={simulatedStanding}
          simulatorActive={simulatorActive}
          targetGradeId={targetGradeId}
          bottleneckTitle={
            (simulatorActive ? simulatedStanding : currentStanding).bottleneckSkillId
              ? levelProfile.competencies.find(
                  (c) =>
                    c.id ===
                    (simulatorActive ? simulatedStanding : currentStanding).bottleneckSkillId
                )?.shortLabel
              : undefined
          }
          onSelectTargetGrade={(gid) => setTargetGradeId(gid)}
        />

        {/* Clean Segmented Workspace Navigation Bar */}
        <div className="px-6 sm:px-8 py-3.5 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] bg-slate-50/45 dark:bg-[#0B1419]/60 flex flex-wrap items-center justify-between gap-3">
          <div className="segmented-rail overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setActiveTab('atlas')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'atlas'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Карта и симулятор
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('topics')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'topics'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Шансы по 14 темам и 8 навыкам
              {atRiskTopicsCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-amber-700 dark:text-amber-400">
                  · {atRiskTopicsCount} риск
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('grades')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'grades'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Gauge className="w-3.5 h-3.5" />
              Грейды, ЗП и динамика
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenMarketView}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Аудит и рынок РФ
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* TAB 1: Interactive Volumetric Competency Atlas + Sector Inspector + Simulator + Branch Switch */}
      {activeTab === 'atlas' && (
        <div className="space-y-7">
          <div
            ref={atlasSectionRef}
            className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch"
          >
            <div className="xl:col-span-7 flex flex-col">
              <CompetencyAtlasMap
                competencies={levelProfile.competencies}
                selection={selection}
                onSelect={setSelection}
                targetGradeId={targetGradeId}
                onChangeTargetGrade={setTargetGradeId}
                simulatorActive={simulatorActive}
                simulatedScores={simulatedScores}
                onToggleSimulator={handleToggleSimulator}
                boostStatuses={boostStatuses}
              />
            </div>

            <div className="xl:col-span-5 flex flex-col">
              <AtlasSectorInspector
                profile={levelProfile}
                selection={selection}
                onSelect={setSelection}
                targetGradeId={targetGradeId}
                simulatorActive={simulatorActive}
                simulatedScores={simulatedScores}
                boostStatuses={boostStatuses}
                addingBoostId={addingBoostId}
                skillDiagnostic={
                  selection.kind === 'skill' ? skillDiagnostics[selection.id] : undefined
                }
                onAddBoostPack={onAddBoostPack}
                onSelectTask={onSelectTask}
                onOpenSectionInTable={onOpenSectionInTable}
                onOpenDrillForCategory={onOpenDrillForCategory}
              />
            </div>
          </div>

          {simulatorActive && (
            <CareerSimulatorPanel
              profile={levelProfile}
              currentStanding={currentStanding}
              simulatedScores={simulatedScores}
              simulatedStanding={simulatedStanding}
              savingLevel={savingLevel}
              onChangeSimulatedScore={(sid, val) =>
                setSimulatedScores((prev) => ({ ...prev, [sid]: val }))
              }
              onApplyPreset={(scores) => setSimulatedScores({ ...scores })}
              onReset={() => setSimulatedScores({ ...levelProfile.skillScoresMap })}
              onApplyAsCalibration={(scores) => {
                onApplySimulatedRatings(scores);
                setSimulatorActive(false);
              }}
              onFocusSkill={(sid) => setSelection({ kind: 'skill', id: sid })}
            />
          )}

          {/* Specialization Branch Choice (Weeks 18–24) */}
          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Ветка специализации (Недели 18–24)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Выбор ветки обновляет ось «Специализация» и прогноз грейда на карте
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              {/* Branch A: CPU */}
              <div
                className={`surface-card p-5 flex flex-col justify-between gap-4 transition-colors ${
                  selectedTrack === 'cpu' ? 'ring-1 ring-blue-600/70 dark:ring-blue-500/70' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ветка А: CPU (RISC-V)
                    </h3>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {branchComparison.cpu.total} зад. · {formatHoursDecimal(branchComparison.cpu.minutes)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {branchComparison.cpu.focus}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/75 dark:border-slate-800">
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Выполнено: {branchComparison.cpu.done}/{branchComparison.cpu.total}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeTrack(selectedTrack === 'cpu' ? 'all' : 'cpu')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedTrack === 'cpu'
                        ? 'bg-blue-700 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {selectedTrack === 'cpu' && <Check className="w-3.5 h-3.5" />}
                    {selectedTrack === 'cpu' ? 'Выбрана ветка CPU' : 'Выбрать CPU'}
                  </button>
                </div>
              </div>

              {/* Branch B: ASIC */}
              <div
                className={`surface-card p-5 flex flex-col justify-between gap-4 transition-colors ${
                  selectedTrack === 'asic' ? 'ring-1 ring-blue-600/70 dark:ring-blue-500/70' : ''
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ветка Б: ASIC (GDSII)
                    </h3>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {branchComparison.asic.total} зад. · {formatHoursDecimal(branchComparison.asic.minutes)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {branchComparison.asic.focus}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/75 dark:border-slate-800">
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Выполнено: {branchComparison.asic.done}/{branchComparison.asic.total}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeTrack(selectedTrack === 'asic' ? 'all' : 'asic')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                      selectedTrack === 'asic'
                        ? 'bg-blue-700 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {selectedTrack === 'asic' && <Check className="w-3.5 h-3.5" />}
                    {selectedTrack === 'asic' ? 'Выбрана ветка ASIC' : 'Выбрать ASIC'}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Deep Per-Topic (14 CSV sections) & Per-Skill Odds Matrix + Quick 0-5 Calibration */}
      {activeTab === 'topics' && (
        <div className="space-y-7">
          <TopicMasteryMatrix
            topicDiagnostics={topicDiagnostics}
            skillDiagnostics={skillDiagnostics}
            levelProfile={levelProfile}
            onSelectTask={onSelectTask}
            onOpenSectionInTable={onOpenSectionInTable}
            onOpenDrillForCategory={onOpenDrillForCategory}
            onFocusSkillOnAtlas={(skillId) => {
              setSelection({ kind: 'skill', id: skillId });
              setActiveTab('atlas');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          {/* Compact Inline Self-Assessment Calibration Matrix */}
          <section className="surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800/85 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Корректировка стартовой базы (0–5)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Если по какому-то направлению уже есть опыт до начала плана — выставьте базу здесь
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                Средний итог: {levelProfile.overallLevel.toFixed(1)} / 5.0
              </span>
            </div>

            <div className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
              {levelProfile.competencies.map((comp) => {
                const diag = skillDiagnostics[comp.id];
                return (
                  <div
                    key={comp.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {comp.title}
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          практика {comp.autoLevel.toFixed(1)} · шанс Jun {diag?.passChanceJunior ?? 0}%
                        </span>
                      </div>
                      {comp.selfAheadOfPractice && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-400">
                          Самооценка выше подтверждённой практики — закройте задачи с приёмкой 4/4
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-400 mr-1">База:</span>
                      <div className="segmented-rail">
                        {[0, 1, 2, 3, 4, 5].map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => onUpdateSkillRating(comp.id, lvl)}
                            aria-label={`Выставить самооценку ${lvl} для ${comp.title}`}
                            className={`w-7 h-7 rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors ${
                              comp.selfLevel === lvl
                                ? 'bg-blue-700 text-white shadow-xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Moscow/SPb Salary Grades Ladder + Market Boost Modules + Growth Timeline */}
      {activeTab === 'grades' && (
        <div className="space-y-7">
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            {/* 5 Selectable Career Grades Table (7 cols) */}
            <div className="xl:col-span-7 surface-card overflow-hidden flex flex-col">
              <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800/85 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Лестница грейдов и зарплат RTL (Москва / СПб, net)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Нажмите на грейд, чтобы сравнить порог на карте компетенций
                  </p>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  YADRO · Syntacore · 2025–2026
                </span>
              </div>

              <div className="divide-y divide-slate-200/75 dark:divide-slate-800/80 flex-1">
                {SELECTABLE_GRADE_IDS.map((gid) => {
                  const g = CAREER_GRADES.find((item) => item.id === gid)!;
                  const isTarget = targetGradeId === gid;
                  const isCurrent = currentStanding.grade.id === gid;
                  const isProjected = projectedStanding.grade.id === gid;
                  const r = evaluateTargetGradeReadiness(levelProfile.skillScoresMap, gid);

                  return (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => {
                        setTargetGradeId(gid);
                        setActiveTab('atlas');
                      }}
                      className={`w-full px-6 py-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isTarget
                          ? 'bg-amber-50/55 dark:bg-amber-950/20'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/35'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {g.label}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-slate-400">
                            {g.minScore.toFixed(1)}–{Math.min(5, g.maxScore).toFixed(1)}
                          </span>
                          {isCurrent && (
                            <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                              · Сейчас вы здесь
                            </span>
                          )}
                          {isProjected && (
                            <span className="text-[11px] font-medium text-violet-700 dark:text-violet-400">
                              · Финиш трека
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {g.marketSummary}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {r.readinessPercent}%
                        </span>
                        <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white w-28 text-right">
                          {g.salaryLabel}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Market Boost Modules (SDC/STA & Python/Tcl) (5 cols) */}
            <div className="xl:col-span-5 surface-card overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800/85">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Модули усиления под Junior+ / Middle
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Закрывают рыночные пробелы базового CSV в один клик
                  </p>
                </div>

                <div className="divide-y divide-slate-200/75 dark:divide-slate-800/80">
                  {boostStatuses.map((st) => {
                    const totalMins = st.pack.tasks.reduce((s, t) => s + t.minutes, 0);
                    const isAdding = addingBoostId === st.pack.id;

                    return (
                      <div key={st.pack.id} className="p-5 sm:px-6 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              {st.pack.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {st.pack.targetGrades} · {st.totalCount} задачи ·{' '}
                              {formatHoursDecimal(totalMins)}
                            </p>
                          </div>
                          <span
                            className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                              st.isFullyAdded
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {st.isFullyAdded
                              ? `${st.completedCount}/${st.totalCount} вып.`
                              : 'Не в плане'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {st.pack.salaryImpactHint}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          {!st.isFullyAdded ? (
                            <button
                              type="button"
                              disabled={isAdding}
                              onClick={() => onAddBoostPack(st.pack.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {isAdding
                                ? 'Добавляем...'
                                : `Добавить ${st.missingBlueprints.length} задачи`}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              <Check className="w-3.5 h-3.5" />
                              В вашем плане
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setSelection({ kind: 'boost', id: st.pack.id });
                              setActiveTab('atlas');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 whitespace-nowrap"
                          >
                            На карте
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <LevelHistoryChart
            actualPoints={historySeries.actualPoints}
            projectedPoints={historySeries.projectedPoints}
            competencies={levelProfile.competencies}
            selectedSkillId={activeSkillIdForChart}
            savingSnapshot={savingLevel}
            onRecordSnapshot={onRecordSnapshot}
          />
        </div>
      )}
    </div>
  );
};
