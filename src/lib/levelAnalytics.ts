import {
  COMPETENCY_IDS,
  CompetencyId,
  Difficulty,
  LevelSnapshotRecord,
  MergedRoadmapTask,
  ROADMAP_END_ISO,
  SkillRatingsMap,
  TrackPreference,
} from '../types/roadmap';
import { addDaysToIso } from './csvParser';

export interface CompetencyDefinition {
  id: CompetencyId;
  title: string;
  shortLabel: string;
  description: string;
  sections: string[];
  yadroTarget: number;
}

export const COMPETENCY_DEFINITIONS: CompetencyDefinition[] = [
  {
    id: 'digital_timing',
    title: 'Цифровая база и тайминги',
    shortLabel: 'База и STA',
    description: 'Комбинаторика, защёлки, setup/hold, STA, сбросы и базовый SystemVerilog.',
    sections: ['G1-G8', 'HDLBits Мостик'],
    yadroTarget: 3.0,
  },
  {
    id: 'rtl_fsm_cdc',
    title: 'RTL-архитектура, FSM и CDC',
    shortLabel: 'RTL / FSM / CDC',
    description: 'Автоматы, конвейеры, Skid Buffer, арбитры, синхронизаторы и Async FIFO.',
    sections: ['R1-R11'],
    yadroTarget: 3.1,
  },
  {
    id: 'amba_buses',
    title: 'Шины и протоколы AMBA',
    shortLabel: 'AMBA шины',
    description: 'AXI-Stream, AXI4-Lite, APB, рукопожатия valid/ready и шинные мосты.',
    sections: ['AMBA (P1-P4)'],
    yadroTarget: 2.9,
  },
  {
    id: 'verification_sva',
    title: 'Верификация: SVA, TB и Formal',
    shortLabel: 'SVA & Formal',
    description: 'SystemVerilog Assertions, самопроверяющиеся тестбенчи, coverage и SymbiYosys.',
    sections: ['SVA (A1-A7)', 'TB & Coverage', 'Formal (F1-F7)'],
    yadroTarget: 2.7,
  },
  {
    id: 'debug_bugs',
    title: 'Отладка и баг-хантинг',
    shortLabel: 'Баг-хантинг',
    description: 'Поиск расхождений синтез/симуляция, скрытых защёлок, CDC-гонок и разбор волн.',
    sections: ['Bugs (H1-H10)'],
    yadroTarget: 2.8,
  },
  {
    id: 'specialization',
    title: 'Специализация (CPU / ASIC)',
    shortLabel: 'CPU / ASIC',
    description: 'Конвейер RV32I, кэш, CSR либо Power/Clock Gating, DFT и OpenLane GDSII.',
    sections: ['CPU (S2/S3/S9)', 'ASIC (S5/S7/S8/W)'],
    yadroTarget: 2.8,
  },
  {
    id: 'embedded_c',
    title: 'Embedded C и системный код',
    shortLabel: 'Embedded C',
    description: 'Указатели, битовые операции, volatile, MMIO-регистры и bare-metal прошивка.',
    sections: ['Embedded C (V0)'],
    yadroTarget: 2.4,
  },
  {
    id: 'project_interview',
    title: 'Проект и собеседование YADRO',
    shortLabel: 'Проект & Собес',
    description: 'Финальный GitHub-проект, решение с чистого листа, лайвкодинг и мок-собеседования.',
    sections: ['Проект', 'Закрепление', 'Собес & Си'],
    yadroTarget: 3.0,
  },
];

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  Easy: 1.0,
  Medium: 1.5,
  Hard: 2.2,
  Expert: 3.0,
  Практика: 1.5,
};

function clampLevel(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(5, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export interface CompetencyScore {
  id: CompetencyId;
  title: string;
  shortLabel: string;
  description: string;
  sections: string[];
  primarySection: string;
  yadroTarget: number;
  selfLevel: number; // 0..5 integer
  autoLevel: number; // 0.0..5.0 verified by tasks + checklist
  effectiveLevel: number; // 0.0..5.0 hybrid combined
  projectedTrackLevel: number; // 0.0..5.0 expected after completing full selected track
  projectedGain: number; // 0.0..5.0 expected growth from current to track end
  totalTasks: number;
  completedTasks: number;
  verifiedTasks: number; // tasks with 4/4 checklist
  totalMinutes: number;
  completedMinutes: number;
  nextTargetLevel: number; // integer 1..5
  gapToNext: number;
  gapToYadro: number;
  tasksNeededForNext: number;
  minutesNeededForNext: number;
  selfAheadOfPractice: boolean;
  recommendedTasks: MergedRoadmapTask[];
}

export interface EngineeringLevelProfile {
  competencies: CompetencyScore[];
  overallLevel: number; // 0.0..5.0
  autoOverallLevel: number; // 0.0..5.0
  selfOverallAvg: number; // 0.0..5.0
  projectedOverallLevel: number; // 0.0..5.0 expected overall after completing full track
  nextOverallTarget: number; // 1..5
  gapToNextOverall: number;
  progressToNextPercent: number; // 0..100 within current integer band
  yadroReadinessPercent: number; // 0..100 toward 4.0 profile
  strongest: CompetencyScore;
  weakest: CompetencyScore;
  prioritizedGaps: CompetencyScore[];
  skillScoresMap: SkillRatingsMap;
  completedTasksTotal: number;
}

export function getCompetencyLabelForTrack(
  def: CompetencyDefinition,
  selectedTrack: TrackPreference
): { title: string; shortLabel: string; description: string } {
  if (def.id !== 'specialization') {
    return {
      title: def.title,
      shortLabel: def.shortLabel,
      description: def.description,
    };
  }
  if (selectedTrack === 'cpu') {
    return {
      title: 'Специализация: CPU (RISC-V)',
      shortLabel: 'CPU RISC-V',
      description: '5-ступенчатый конвейер RV32I, Hazard/Forwarding, I-Cache, BHT и CSR.',
    };
  }
  if (selectedTrack === 'asic') {
    return {
      title: 'Специализация: ASIC (GDSII)',
      shortLabel: 'ASIC GDSII',
      description: 'Clock/Power Gating, DFT/JTAG, STA, OpenLane 2 (Sky130) RTL-to-GDSII.',
    };
  }
  return {
    title: def.title,
    shortLabel: def.shortLabel,
    description: def.description,
  };
}

export function computeEngineeringLevelProfile(
  visibleTasks: MergedRoadmapTask[],
  skillRatings: SkillRatingsMap,
  selectedTrack: TrackPreference,
  todayIso: string
): EngineeringLevelProfile {
  const bySection = new Map<string, MergedRoadmapTask[]>();
  for (const t of visibleTasks) {
    const arr = bySection.get(t.section) ?? [];
    arr.push(t);
    bySection.set(t.section, arr);
  }

  const competencies: CompetencyScore[] = COMPETENCY_DEFINITIONS.map((def) => {
    const labelInfo = getCompetencyLabelForTrack(def, selectedTrack);
    const skillTasks: MergedRoadmapTask[] = [];
    for (const sec of def.sections) {
      const list = bySection.get(sec);
      if (list) skillTasks.push(...list);
    }

    let totalWeight = 0;
    let earnedWeight = 0;
    let completedTasks = 0;
    let verifiedTasks = 0;
    let hardExpertCount = 0;
    let totalMinutes = 0;
    let completedMinutes = 0;

    for (const t of skillTasks) {
      const w = DIFFICULTY_WEIGHT[t.difficulty] ?? 1.5;
      totalWeight += w;
      totalMinutes += t.minutes;
      if (t.difficulty === 'Hard' || t.difficulty === 'Expert') {
        hardExpertCount += 1;
      }
      const clFrac = t.checklistDoneCount / 4;

      if (t.done) {
        completedTasks += 1;
        completedMinutes += t.minutes;
        if (t.checklistDoneCount === 4) {
          verifiedTasks += 1;
          earnedWeight += w;
        } else {
          earnedWeight += w * (0.85 + 0.15 * clFrac);
        }
      } else if (t.checklistDoneCount > 0) {
        earnedWeight += w * (0.15 * clFrac);
      }
    }

    const completionRatio = totalWeight > 0 ? Math.min(1, earnedWeight / totalWeight) : 0;
    const selfLevel = Math.max(0, Math.min(5, Math.round(skillRatings[def.id] ?? 0)));

    // Honest self-study roadmap ceiling on a real 0..5 career scale:
    // 2.0 = Intern, 3.0 = Junior, 3.6 = Strong Junior, 4.4 = Middle (2-4y commercial), 5.0 = Senior (5+y tape-out).
    // Even 100% completion of a 6-month study roadmap peaks in Junior / Strong Junior (2.7–3.65), never Middle/Senior.
    const hours = totalMinutes / 60;
    const depthScore = Math.min(1, Math.log1p(totalWeight) / Math.log1p(120));
    const rigorBonus = Math.min(0.28, hardExpertCount * 0.018 + (hours > 40 ? 0.14 : 0));
    const roadmapPracticeCap =
      totalWeight > 0
        ? Math.min(3.65, Math.max(2.3, 1.9 + depthScore * 1.48 + rigorBonus))
        : 0;

    const autoRaw = clampLevel(completionRatio * roadmapPracticeCap);
    const autoLevel = round2(autoRaw);

    // Hybrid model respecting realistic career ceiling:
    // Tasks lift you from your baseline up to the roadmap ceiling; if you already have commercial Middle/Senior
    // experience (selfLevel > roadmapPracticeCap), tasks give only a modest polish without inflating to Senior from scratch.
    const projectedCeilingRaw =
      selfLevel <= roadmapPracticeCap
        ? roadmapPracticeCap
        : Math.min(5, selfLevel + 0.15);

    const effectiveRaw = clampLevel(
      selfLevel + (projectedCeilingRaw - selfLevel) * completionRatio
    );
    const effectiveLevel = round2(effectiveRaw);

    const projectedTrackLevel = round2(
      clampLevel(Math.max(effectiveLevel, projectedCeilingRaw))
    );
    const projectedGain = round2(Math.max(0, projectedTrackLevel - effectiveLevel));

    const nextTargetLevel = effectiveLevel >= 5 ? 5 : Math.min(5, Math.floor(effectiveLevel) + 1);
    const gapToNext = round2(Math.max(0, nextTargetLevel - effectiveLevel));
    const gapToYadro = round2(Math.max(0, def.yadroTarget - effectiveLevel));

    // Estimate how many uncompleted tasks are needed to reach nextTargetLevel (if reachable within roadmap cap)
    const uncompleted = skillTasks
      .filter((t) => !t.done)
      .sort((a, b) => {
        const aOverdue = a.effectiveIsoDate && a.effectiveIsoDate < todayIso ? 0 : 1;
        const bOverdue = b.effectiveIsoDate && b.effectiveIsoDate < todayIso ? 0 : 1;
        if (aOverdue !== bOverdue) return aOverdue - bOverdue;
        if (a.effectiveIsoDate && b.effectiveIsoDate && a.effectiveIsoDate !== b.effectiveIsoDate) {
          return a.effectiveIsoDate.localeCompare(b.effectiveIsoDate);
        }
        return (DIFFICULTY_WEIGHT[b.difficulty] ?? 1.5) - (DIFFICULTY_WEIGHT[a.difficulty] ?? 1.5);
      });

    let tasksNeededForNext = 0;
    let minutesNeededForNext = 0;
    if (
      gapToNext > 0 &&
      totalWeight > 0 &&
      projectedCeilingRaw > selfLevel &&
      nextTargetLevel <= projectedCeilingRaw + 0.01
    ) {
      const requiredRatio = (nextTargetLevel - selfLevel) / (projectedCeilingRaw - selfLevel);
      const requiredWeight = requiredRatio * totalWeight;
      let simulatedWeight = earnedWeight;
      for (const candidate of uncompleted) {
        if (simulatedWeight >= requiredWeight) break;
        simulatedWeight += DIFFICULTY_WEIGHT[candidate.difficulty] ?? 1.5;
        tasksNeededForNext += 1;
        minutesNeededForNext += candidate.minutes;
      }
    }

    // Pick primary section with the most tasks for quick table jump
    let primarySection = def.sections[0];
    let maxSecCount = -1;
    for (const sec of def.sections) {
      const cnt = (bySection.get(sec) ?? []).length;
      if (cnt > maxSecCount) {
        maxSecCount = cnt;
        primarySection = sec;
      }
    }

    return {
      id: def.id,
      title: labelInfo.title,
      shortLabel: labelInfo.shortLabel,
      description: labelInfo.description,
      sections: def.sections,
      primarySection,
      yadroTarget: def.yadroTarget,
      selfLevel,
      autoLevel,
      effectiveLevel,
      projectedTrackLevel,
      projectedGain,
      totalTasks: skillTasks.length,
      completedTasks,
      verifiedTasks,
      totalMinutes,
      completedMinutes,
      nextTargetLevel,
      gapToNext,
      gapToYadro,
      tasksNeededForNext,
      minutesNeededForNext,
      selfAheadOfPractice: selfLevel - autoLevel >= 1.5,
      recommendedTasks: uncompleted.slice(0, 3),
    };
  });

  const n = competencies.length || 1;
  const overallLevel = round2(
    competencies.reduce((s, c) => s + c.effectiveLevel, 0) / n
  );
  const autoOverallLevel = round2(
    competencies.reduce((s, c) => s + c.autoLevel, 0) / n
  );
  const selfOverallAvg = round2(
    competencies.reduce((s, c) => s + c.selfLevel, 0) / n
  );
  const projectedOverallLevel = round2(
    competencies.reduce((s, c) => s + c.projectedTrackLevel, 0) / n
  );

  const currentFloor = Math.floor(overallLevel);
  const nextOverallTarget = overallLevel >= 5 ? 5 : Math.min(5, currentFloor + 1);
  const gapToNextOverall = round2(Math.max(0, nextOverallTarget - overallLevel));
  const progressToNextPercent =
    overallLevel >= 5 ? 100 : Math.round((overallLevel - currentFloor) * 100);

  const yadroRatioSum = competencies.reduce(
    (s, c) => s + Math.min(1, c.effectiveLevel / c.yadroTarget),
    0
  );
  const yadroReadinessPercent = Math.round((yadroRatioSum / n) * 100);

  const sortedAsc = [...competencies].sort((a, b) => a.effectiveLevel - b.effectiveLevel);
  const weakest = sortedAsc[0];
  const strongest = sortedAsc[sortedAsc.length - 1];

  const targetBar = Math.max(nextOverallTarget, 1);
  const prioritizedGaps = sortedAsc.filter(
    (c) => c.effectiveLevel < Math.max(targetBar, c.yadroTarget)
  );

  const skillScoresMap = COMPETENCY_IDS.reduce((acc, id) => {
    const found = competencies.find((c) => c.id === id);
    acc[id] = found ? found.effectiveLevel : 0;
    return acc;
  }, {} as SkillRatingsMap);

  const completedTasksTotal = visibleTasks.filter((t) => t.done).length;

  return {
    competencies,
    overallLevel,
    autoOverallLevel,
    selfOverallAvg,
    projectedOverallLevel,
    nextOverallTarget,
    gapToNextOverall,
    progressToNextPercent,
    yadroReadinessPercent,
    strongest,
    weakest,
    prioritizedGaps,
    skillScoresMap,
    completedTasksTotal,
  };
}

export interface LevelHistoryPoint {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  overallLevel: number;
  autoLevel: number;
  selfAvg: number;
  completedTasks: number;
  skillScores: SkillRatingsMap;
  kind: 'snapshot' | 'live' | 'projected';
  sourceLabel: string;
}

export function buildLevelHistorySeries(
  snapshots: LevelSnapshotRecord[],
  profile: EngineeringLevelProfile,
  todayIso: string
): {
  actualPoints: LevelHistoryPoint[];
  projectedPoints: LevelHistoryPoint[];
} {
  const byDate = new Map<string, LevelHistoryPoint>();

  const sortedSnapshots = [...snapshots].sort((a, b) =>
    a.recordedDate.localeCompare(b.recordedDate)
  );

  for (const snap of sortedSnapshots) {
    byDate.set(snap.recordedDate, {
      id: snap.id,
      date: snap.recordedDate,
      label: snap.recordedDate,
      overallLevel: round1(snap.overallLevel),
      autoLevel: round1(snap.autoLevel),
      selfAvg: round1(snap.selfAvg),
      completedTasks: snap.completedTasks,
      skillScores: snap.skillScores,
      kind: 'snapshot',
      sourceLabel:
        snap.source === 'calibration'
          ? 'Калибровка'
          : snap.source === 'milestone'
            ? 'Рубеж'
            : 'Срез',
    });
  }

  // Always include live today point reflecting latest completed tasks & ratings
  const existingToday = byDate.get(todayIso);
  byDate.set(todayIso, {
    id: existingToday?.id ?? `live_${todayIso}`,
    date: todayIso,
    label: todayIso,
    overallLevel: round1(profile.overallLevel),
    autoLevel: round1(profile.autoOverallLevel),
    selfAvg: round1(profile.selfOverallAvg),
    completedTasks: profile.completedTasksTotal,
    skillScores: profile.skillScoresMap,
    kind: existingToday ? 'snapshot' : 'live',
    sourceLabel: existingToday ? existingToday.sourceLabel : 'Текущий уровень',
  });

  const actualPoints = Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Build clean projected milestones from today through May 31, 2027
  const projectedPoints: LevelHistoryPoint[] = [];
  const lastActual = actualPoints[actualPoints.length - 1];
  if (lastActual && todayIso < ROADMAP_END_ISO) {
    const startMs = Date.parse(`${todayIso}T00:00:00Z`);
    const endMs = Date.parse(`${ROADMAP_END_ISO}T00:00:00Z`);
    const totalDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000));
    const steps = 4;

    for (let i = 1; i <= steps; i++) {
      const frac = i / steps;
      const projDate =
        i === steps ? ROADMAP_END_ISO : addDaysToIso(todayIso, Math.round(totalDays * frac));
      const finalOverall = Math.max(lastActual.overallLevel, profile.projectedOverallLevel);
      const targetOverall = round1(
        clampLevel(lastActual.overallLevel + (finalOverall - lastActual.overallLevel) * frac)
      );
      const projSkills = COMPETENCY_IDS.reduce((acc, id) => {
        const cur = lastActual.skillScores[id] ?? 0;
        const comp = profile.competencies.find((c) => c.id === id);
        const target = Math.max(cur, comp?.projectedTrackLevel ?? 4.4);
        acc[id] = round1(clampLevel(cur + (target - cur) * frac));
        return acc;
      }, {} as SkillRatingsMap);

      projectedPoints.push({
        id: `proj_${projDate}`,
        date: projDate,
        label: projDate,
        overallLevel: Math.max(lastActual.overallLevel, targetOverall),
        autoLevel: round1(
          clampLevel(
            lastActual.autoLevel +
              (Math.max(lastActual.autoLevel, profile.projectedOverallLevel) - lastActual.autoLevel) *
                frac
          )
        ),
        selfAvg: lastActual.selfAvg,
        completedTasks: lastActual.completedTasks,
        skillScores: projSkills,
        kind: 'projected',
        sourceLabel: i === steps ? 'Прогноз после трека' : 'Прогноз плана',
      });
    }
  }

  return { actualPoints, projectedPoints };
}
