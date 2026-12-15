import { CompetencyId, Difficulty, MergedRoadmapTask } from '../types/roadmap';
import { DrillCategory, DrillProgressMap, INTERVIEW_DRILL_QUESTIONS } from './interviewDrill';
import { CompetencyScore, EngineeringLevelProfile } from './levelAnalytics';

export type ReadinessBand = 'not_started' | 'at_risk' | 'borderline' | 'solid';

export interface SkillInterviewDiagnostic {
  id: CompetencyId;
  passChanceIntern: number;
  passChanceJunior: number;
  passChanceJuniorPlus: number;
  projectedJuniorChanceAfterTrack: number;
  bandForJunior: ReadinessBand;
  verdictLabel: string;
  interviewWeight: 'Критический (срез сразу)' | 'Высокий' | 'Средний';
  verified4of4Pct: number;
  hardExpertDone: number;
  hardExpertTotal: number;
  notesPct: number;
  reviewBacklogCount: number;
  overdueCount: number;
  drillCategory: DrillCategory;
  drillKnown: number;
  drillTotal: number;
  typicalInterviewChecks: string[];
  commonFailReason: string;
  honestBlocker: string;
  nextActionBoostHint: string;
}

export interface TopicDeepDiagnostic {
  section: string;
  stage: string;
  stageOrder: number;
  competencyId: CompetencyId;
  competencyShortLabel: string;
  totalTasks: number;
  completedTasks: number;
  completionPct: number;
  verified4of4Count: number;
  verified4of4Pct: number;
  hardExpertTotal: number;
  hardExpertDone: number;
  reviewCount: number;
  overdueCount: number;
  notesCount: number;
  notesPct: number;
  totalMinutes: number;
  completedMinutes: number;
  topicLevel: number; // 0.0..5.0 realistic verified level for this specific topic
  topicCap: number; // realistic ceiling of this topic in the CSV
  topicGradeLabel: string;
  passChanceIntern: number;
  passChanceJunior: number;
  passChanceJuniorPlus: number;
  projectedJuniorAfterTopic: number;
  bandForJunior: ReadinessBand;
  interviewFrequency: 'Спрашивают почти всегда' | 'Часто на тех. собесе' | 'Профильный / доп. плюс';
  interviewFocus: string;
  commonFailTrap: string;
  honestBlocker: string;
  drillCategory: DrillCategory;
  drillKnown: number;
  drillTotal: number;
  nextPriorityTask: MergedRoadmapTask | null;
}

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  Easy: 1.0,
  Medium: 1.5,
  Hard: 2.2,
  Expert: 3.0,
  Практика: 1.5,
};

interface SkillMeta {
  interviewWeight: 'Критический (срез сразу)' | 'Высокий' | 'Средний';
  drillCategory: DrillCategory;
  typicalInterviewChecks: string[];
  commonFailReason: string;
}

const SKILL_INTERVIEW_META: Record<CompetencyId, SkillMeta> = {
  digital_timing: {
    interviewWeight: 'Критический (срез сразу)',
    drillCategory: 'Тайминги & STA',
    typicalInterviewChecks: [
      'Вывести формулы Setup/Hold slack и объяснить знак clock skew',
      'Найти скрытую защёлку (latch) в `always_comb` и починить код',
      'Объяснить разницу blocking `=` и non-blocking `<=` в симуляции',
    ],
    commonFailReason:
      'Путают Setup и Hold (думают, что Hold лечится снижением частоты) или допускают латчи/гонки в базовом SystemVerilog.',
  },
  rtl_fsm_cdc: {
    interviewWeight: 'Критический (срез сразу)',
    drillCategory: 'CDC & FIFO',
    typicalInterviewChecks: [
      'Написать Async FIFO (Gray pointers + `full`/`empty`) с чистого листа',
      'Реализовать Skid Buffer на `valid/ready` без падения пропускной способности',
      'Пояснить передачу импульса fast→slow и запрет комбинаторики перед 2-FF',
    ],
    commonFailReason:
      'Ошибаются в условии `full` по коду Грея (инвертируют 1 бит вместо 2) или не умеют разрывать комбинационный путь `ready`.',
  },
  amba_buses: {
    interviewWeight: 'Высокий',
    drillCategory: 'AMBA AXI / APB',
    typicalInterviewChecks: [
      'Правило зависимостей `VALID`/`READY` в AXI4 и сценарии deadlock',
      'Фазы APB (IDLE/SETUP/ACCESS) и вставка wait-states через `PREADY`',
      'Почему AXI burst не пересекает границу 4 КБ и стабильность payload',
    ],
    commonFailReason:
      'Завязывают `VALID` комбинационно на `READY` (мгновенный deadlock в протоколе) или забывают стабильность данных при `!READY`.',
  },
  verification_sva: {
    interviewWeight: 'Высокий',
    drillCategory: 'SystemVerilog & SVA',
    typicalInterviewChecks: [
      'Написать SVA-ассерт стабильности `valid && !ready |=> $stable(data)`',
      'Отличие `|->` от `|=>`, роль `disable iff` и ловушка vacuous pass',
      'Разница между Code Coverage и Functional Coverage (`covergroup`)',
    ],
    commonFailReason:
      'Считают 100% line coverage гарантией отсутствия багов и путают тактность `|->` и `|=>` на доске.',
  },
  debug_bugs: {
    interviewWeight: 'Высокий',
    drillCategory: 'SystemVerilog & SVA',
    typicalInterviewChecks: [
      'Найти баг смешивания `signed`/`unsigned` в арифметике SystemVerilog',
      'Разобрать расхождение RTL-симуляции и синтезированной схемы (netlist)',
      'По волнам GTKWave определить причину off-by-one или пропавшего handshake',
    ],
    commonFailReason:
      'Ищут баги методом «тыка» без систематического чтения волн, линтов и проверки граничных условий (reset, overflow, signed).',
  },
  specialization: {
    interviewWeight: 'Высокий',
    drillCategory: 'RISC-V & Embedded C',
    typicalInterviewChecks: [
      'CPU: диаграмма Load-Use hazard, forwarding, branch penalty и кэш-промах',
      'ASIC: зачем нужна ICG-ячейка для clock gating и базовые SDC-ограничения',
      'Обосновать архитектурные trade-offs (площадь vs частота vs латентность)',
    ],
    commonFailReason:
      'Знают определения по верхам, но не могут расписать потактовую диаграмму конвейера или объяснить, откуда берётся критический путь.',
  },
  embedded_c: {
    interviewWeight: 'Средний',
    drillCategory: 'RISC-V & Embedded C',
    typicalInterviewChecks: [
      'Роль `volatile` для MMIO-регистров и почему он не заменяет `fence`/атомарность',
      'Битовые идиомы в C: степень двойки, выравнивание адреса, маски, endianness',
      'Чтение/запись по адресам памяти через указатели в bare-metal прошивке',
    ],
    commonFailReason:
      'Забывают краевые кейсы (`n == 0`, переполнение signed int) и путают оптимизации компилятора с кэшированием CPU.',
  },
  project_interview: {
    interviewWeight: 'Критический (срез сразу)',
    drillCategory: 'FSM & Конвейеры',
    typicalInterviewChecks: [
      '10-минутная защита своего GitHub-проекта: блок-схема, критический путь, тесты',
      'Таймерный лайвкодинг 30–45 мин без IDE-подсказок (FSM / Arbiter / FIFO)',
      'Ответы на «почему выбрал именно такую архитектуру и какой баг чинил дольше всего»',
    ],
    commonFailReason:
      'Проект есть, но кандидат плавает в собственных модулях, не прогонял `verilator -Wall` или теряется на таймерном лайвкодинге.',
  },
};

interface SectionMeta {
  competencyId: CompetencyId;
  competencyShortLabel: string;
  interviewFrequency: 'Спрашивают почти всегда' | 'Часто на тех. собесе' | 'Профильный / доп. плюс';
  interviewFocus: string;
  commonFailTrap: string;
  drillCategory: DrillCategory;
  topicCap: number;
}

const SECTION_META: Record<string, SectionMeta> = {
  'G1-G8': {
    competencyId: 'digital_timing',
    competencyShortLabel: 'База и STA',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'Комбинационная логика, триггеры, формулы Setup/Hold, clock skew, сбросы и базовые SDC/STA.',
    commonFailTrap: 'Путаница в знаке clock skew и попытка лечить Hold violation снижением частоты.',
    drillCategory: 'Тайминги & STA',
    topicCap: 3.4,
  },
  'HDLBits Мостик': {
    competencyId: 'digital_timing',
    competencyShortLabel: 'База и STA',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'Скорость безошибочного написания чистого синтезируемого SystemVerilog без латчей и ошибок разрядности.',
    commonFailTrap: 'Синтаксические затыки на доске и смешивание blocking/non-blocking.',
    drillCategory: 'SystemVerilog & SVA',
    topicCap: 2.9,
  },
  'R1-R11': {
    competencyId: 'rtl_fsm_cdc',
    competencyShortLabel: 'RTL / FSM / CDC',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'FSM Мура/Мили, конвейеры, Skid Buffer, Round-Robin Arbiter, 2-FF/Toggle CDC и Async FIFO.',
    commonFailTrap: 'Срез на условии `full` в Async FIFO (2 старших бита Грея) и комбинационном `ready`.',
    drillCategory: 'CDC & FIFO',
    topicCap: 3.6,
  },
  'AMBA (P1-P4)': {
    competencyId: 'amba_buses',
    competencyShortLabel: 'AMBA шины',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'AXI-Stream, AXI4-Lite, APB, правила `VALID`/`READY`, границы 4 КБ, шинные арбитры и мосты.',
    commonFailTrap: 'Deadlock из-за зависимости `VALID` от `READY` или изменение данных до handshake.',
    drillCategory: 'AMBA AXI / APB',
    topicCap: 3.4,
  },
  'SVA (A1-A7)': {
    competencyId: 'verification_sva',
    competencyShortLabel: 'SVA & Formal',
    interviewFrequency: 'Часто на тех. собесе',
    interviewFocus: 'Импликации `|->` / `|=>`, последовательности `##`, `$stable`/`$past`, `disable iff`, свойства протоколов.',
    commonFailTrap: 'Путаница в тактности импликаций и игнорирование vacuous success.',
    drillCategory: 'SystemVerilog & SVA',
    topicCap: 3.3,
  },
  'TB & Coverage': {
    competencyId: 'verification_sva',
    competencyShortLabel: 'SVA & Formal',
    interviewFrequency: 'Часто на тех. собесе',
    interviewFocus: 'Самопроверяемые тестбенчи (scoreboard, golden model), граничные тесты, функциональное и кодовое покрытие.',
    commonFailTrap: 'Отождествление 100% line coverage с отсутствием ошибок в RTL.',
    drillCategory: 'SystemVerilog & SVA',
    topicCap: 3.1,
  },
  'Formal (F1-F7)': {
    competencyId: 'verification_sva',
    competencyShortLabel: 'SVA & Formal',
    interviewFrequency: 'Профильный / доп. плюс',
    interviewFocus: 'Ограниченный модельный анализ (BMC), индукция, `assume`/`assert`/`cover` в SymbiYosys.',
    commonFailTrap: 'Over-constraining через неаккуратные `assume`, которые прячут реальные баги.',
    drillCategory: 'SystemVerilog & SVA',
    topicCap: 3.2,
  },
  'Bugs (H1-H10)': {
    competencyId: 'debug_bugs',
    competencyShortLabel: 'Баг-хантинг',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'Отлов скрытых латчей, signed/unsigned ловушек, CDC-гонок, сбросов и off-by-one ошибок по коду и волнам.',
    commonFailTrap: 'Не замечают потерю знаковости при смешивании `signed` и `unsigned` или срезах шины.',
    drillCategory: 'SystemVerilog & SVA',
    topicCap: 3.5,
  },
  'CPU (S2/S3/S9)': {
    competencyId: 'specialization',
    competencyShortLabel: 'CPU / ASIC',
    interviewFrequency: 'Часто на тех. собесе',
    interviewFocus: '5-ступенчатый конвейер RV32I, Load-Use hazard, Forwarding, Branch flush, Direct-Mapped I-Cache, CSR.',
    commonFailTrap: 'Неспособность расписать потактовую диаграмму stall + forwarding при `LW -> ADD`.',
    drillCategory: 'RISC-V & Embedded C',
    topicCap: 3.5,
  },
  'ASIC (S5/S7/S8/W)': {
    competencyId: 'specialization',
    competencyShortLabel: 'CPU / ASIC',
    interviewFrequency: 'Профильный / доп. плюс',
    interviewFocus: 'ICG Clock Gating, Power Gating, Elmore delay, DFT/Scan/JTAG, OpenLane 2 (Sky130) RTL-to-GDSII.',
    commonFailTrap: 'Попытка делать clock gating обычным `AND` вместо ячейки ICG (глитчи на клоке).',
    drillCategory: 'Тайминги & STA',
    topicCap: 3.4,
  },
  'Embedded C (V0)': {
    competencyId: 'embedded_c',
    competencyShortLabel: 'Embedded C',
    interviewFrequency: 'Часто на тех. собесе',
    interviewFocus: 'Указатели, битовые операции, `volatile` для MMIO, выравнивание памяти, барьеры и bare-metal драйверы.',
    commonFailTrap: 'Уверенность, что `volatile` решает вопросы кэша и многопоточности.',
    drillCategory: 'RISC-V & Embedded C',
    topicCap: 3.1,
  },
  'Проект': {
    competencyId: 'project_interview',
    competencyShortLabel: 'Проект & Собес',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'Собственный завершённый GitHub-проект (RV32I или ASIC GDSII) с Verilator -Wall, Yosys, тестами и схемами.',
    commonFailTrap: 'Код не запускается одной командой или автор не может объяснить критический путь своего блока.',
    drillCategory: 'FSM & Конвейеры',
    topicCap: 3.6,
  },
  'Закрепление': {
    competencyId: 'project_interview',
    competencyShortLabel: 'Проект & Собес',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'Воспроизведение базовых и сложных блоков с чистого листа без подсказок и гугла.',
    commonFailTrap: 'Иллюзия знания при чтении чужого кода — на чистом листе всплывают пробелы в деталях.',
    drillCategory: 'FSM & Конвейеры',
    topicCap: 3.3,
  },
  'Собес & Си': {
    competencyId: 'project_interview',
    competencyShortLabel: 'Проект & Собес',
    interviewFrequency: 'Спрашивают почти всегда',
    interviewFocus: 'Таймерный лайвкодинг, устные ответы на вопросы по таймингам/CDC/AXI и системный C на время.',
    commonFailTrap: 'Потеря темпа под таймером и отсутствие навыка проговаривать инженерные рассуждения вслух.',
    drillCategory: 'Тайминги & STA',
    topicCap: 3.5,
  },
};

function clampPct(v: number, min = 3, max = 94): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

function getBand(chance: number, completedTasks: number, selfLevel = 0): ReadinessBand {
  if (completedTasks === 0 && selfLevel === 0) return 'not_started';
  if (chance >= 70) return 'solid';
  if (chance >= 45) return 'borderline';
  return 'at_risk';
}

function getGradeLabelForLevel(level: number): string {
  if (level >= 3.4) return 'Junior+';
  if (level >= 2.6) return 'Junior';
  if (level >= 1.7) return 'Стажёр';
  if (level >= 0.8) return 'База';
  return 'Ноль';
}

function getDrillStatsForCategory(
  category: DrillCategory,
  drillProgress: DrillProgressMap
): { known: number; shaky: number; total: number; scoreRatio: number } {
  const qs = INTERVIEW_DRILL_QUESTIONS.filter((q) => q.category === category);
  const total = qs.length;
  let known = 0;
  let shaky = 0;
  for (const q of qs) {
    const st = drillProgress[q.id]?.confidence;
    if (st === 'known') known += 1;
    else if (st === 'shaky') shaky += 1;
  }
  const scoreRatio = total > 0 ? (known + shaky * 0.45) / total : 0;
  return { known, shaky, total, scoreRatio };
}

function computeTopicOrSkillChances(params: {
  honestLevel: number;
  verified4of4Pct: number;
  completedTasks: number;
  hardExpertDone: number;
  hardExpertTotal: number;
  reviewCount: number;
  drillScoreRatio: number;
  drillAttempted: boolean;
}): { intern: number; junior: number; juniorPlus: number } {
  const {
    honestLevel,
    verified4of4Pct,
    completedTasks,
    hardExpertDone,
    hardExpertTotal,
    reviewCount,
    drillScoreRatio,
    drillAttempted,
  } = params;

  // Penalty if completed tasks lack 4/4 engineering verification
  const integrityMultiplier =
    completedTasks >= 3 ? 0.72 + 0.28 * (verified4of4Pct / 100) : 0.82;

  // Hard/Expert completion factor (crucial for Junior / Junior+)
  const hardRatio =
    hardExpertTotal > 0 ? Math.min(1, hardExpertDone / hardExpertTotal) : Math.min(1, honestLevel / 3);

  // Small penalty for unresolved review backlog
  const reviewPenalty = Math.min(14, reviewCount * 3);

  // Bonus/adjustment from real blitz drill verification
  const drillBonus = drillAttempted ? Math.round(drillScoreRatio * 14) : 0;

  const intern = clampPct(
    (Math.min(1, honestLevel / 2.0) * 76 + hardRatio * 10) * integrityMultiplier +
      drillBonus * 0.8 -
      reviewPenalty * 0.6,
    4,
    94
  );

  const junior = clampPct(
    (Math.min(1, honestLevel / 2.95) * 66 + hardRatio * 20) * integrityMultiplier +
      drillBonus -
      reviewPenalty,
    3,
    90
  );

  const juniorPlus = clampPct(
    (Math.min(1, honestLevel / 3.55) * 56 + hardRatio * 24) * integrityMultiplier +
      drillBonus * 0.9 -
      reviewPenalty * 1.1,
    2,
    82
  );

  return { intern, junior, juniorPlus };
}

export function computeSkillInterviewDiagnostics(
  profile: EngineeringLevelProfile,
  visibleTasks: MergedRoadmapTask[],
  drillProgress: DrillProgressMap,
  todayIso: string
): Record<CompetencyId, SkillInterviewDiagnostic> {
  const result = {} as Record<CompetencyId, SkillInterviewDiagnostic>;

  for (const comp of profile.competencies) {
    const meta = SKILL_INTERVIEW_META[comp.id];
    const secSet = new Set(comp.sections);
    const skillTasks = visibleTasks.filter((t) => secSet.has(t.section));
    const doneTasks = skillTasks.filter((t) => t.done);

    const verified4of4Pct =
      doneTasks.length > 0
        ? Math.round((comp.verifiedTasks / doneTasks.length) * 100)
        : 0;
    const hardExpertTasks = skillTasks.filter(
      (t) => t.difficulty === 'Hard' || t.difficulty === 'Expert'
    );
    const hardExpertTotal = hardExpertTasks.length;
    const hardExpertDone = hardExpertTasks.filter((t) => t.done).length;
    const notesOnDone = doneTasks.filter((t) => t.hasPersonalNote).length;
    const notesPct =
      doneTasks.length > 0 ? Math.round((notesOnDone / doneTasks.length) * 100) : 0;
    const reviewBacklogCount = skillTasks.filter((t) => t.review).length;
    const overdueCount = skillTasks.filter(
      (t) => !t.done && t.effectiveIsoDate && t.effectiveIsoDate < todayIso
    ).length;

    const drillStats = getDrillStatsForCategory(meta.drillCategory, drillProgress);
    const drillAttempted = drillStats.known + drillStats.shaky > 0;

    // Conservative honest level: self-assessment cannot inflate interview pass chance more than +0.65 above verified practice
    const honestLevel = Math.min(comp.effectiveLevel, comp.autoLevel + 0.65);

    const chances = computeTopicOrSkillChances({
      honestLevel,
      verified4of4Pct,
      completedTasks: comp.completedTasks,
      hardExpertDone,
      hardExpertTotal,
      reviewCount: reviewBacklogCount,
      drillScoreRatio: drillStats.scoreRatio,
      drillAttempted,
    });

    const projectedJuniorChanceAfterTrack = clampPct(
      Math.min(1, comp.projectedTrackLevel / 2.95) * 68 + 18 + Math.round(drillStats.scoreRatio * 6),
      25,
      90
    );

    const bandForJunior = getBand(chances.junior, comp.completedTasks, comp.selfLevel);

    let honestBlocker = '';
    if (comp.completedTasks === 0 && comp.selfLevel === 0) {
      honestBlocker = 'Навык ещё не затронут практикой — любой вопрос по этой теме на собесе будет провалом.';
    } else if (comp.selfLevel - comp.autoLevel >= 1.2) {
      honestBlocker = `Самооценка (${comp.selfLevel}/5) сильно опережает подтверждённые задачи (${comp.autoLevel.toFixed(1)}/5) — высокий риск срезаться на деталях.`;
    } else if (comp.completedTasks >= 4 && verified4of4Pct < 55) {
      honestBlocker = `Низкая честная приёмка (${verified4of4Pct}% задач прошли 4/4): закрыто галочками без Verilator/Yosys/волн.`;
    } else if (hardExpertTotal > 0 && hardExpertDone < Math.ceil(hardExpertTotal * 0.4)) {
      honestBlocker = `Закрыто мало боевых задач Hard/Expert (${hardExpertDone}/${hardExpertTotal}) — именно их проверяют на Junior RTL.`;
    } else if (reviewBacklogCount >= 2) {
      honestBlocker = `В очереди повтора висит ${reviewBacklogCount} тем — нужно прогнать их с чистого листа.`;
    } else if (drillStats.known < Math.ceil(drillStats.total * 0.5)) {
      honestBlocker = `Практика есть, но устный блиц по «${meta.drillCategory}» закрыт лишь на ${drillStats.known}/${drillStats.total}.`;
    } else {
      honestBlocker = 'Уверенная подтверждённая база — поддерживайте форму таймерными лайвкодингами.';
    }

    const nextTask = comp.recommendedTasks[0];
    const nextActionBoostHint = nextTask
      ? `Следующий рычаг: закройте «${nextTask.code ? `${nextTask.code} ` : ''}${nextTask.cleanTitle}» с приёмкой 4/4 и прогоните блиц «${meta.drillCategory}».`
      : `Прогоните блиц-тренажёр по «${meta.drillCategory}» и закрепите навык на мок-собеседовании.`;

    const verdictLabel =
      bandForJunior === 'solid'
        ? 'Проходной уровень на Junior'
        : bandForJunior === 'borderline'
          ? 'Погранично (50/50 · зависит от вопросов)'
          : bandForJunior === 'not_started'
            ? 'Ещё не начато'
            : 'Высокий риск срезаться на собесе';

    result[comp.id] = {
      id: comp.id,
      passChanceIntern: chances.intern,
      passChanceJunior: chances.junior,
      passChanceJuniorPlus: chances.juniorPlus,
      projectedJuniorChanceAfterTrack,
      bandForJunior,
      verdictLabel,
      interviewWeight: meta.interviewWeight,
      verified4of4Pct,
      hardExpertDone,
      hardExpertTotal,
      notesPct,
      reviewBacklogCount,
      overdueCount,
      drillCategory: meta.drillCategory,
      drillKnown: drillStats.known,
      drillTotal: drillStats.total,
      typicalInterviewChecks: meta.typicalInterviewChecks,
      commonFailReason: meta.commonFailReason,
      honestBlocker,
      nextActionBoostHint,
    };
  }

  return result;
}

export function computeTopicDeepDiagnostics(
  visibleTasks: MergedRoadmapTask[],
  profile: EngineeringLevelProfile,
  drillProgress: DrillProgressMap,
  todayIso: string
): TopicDeepDiagnostic[] {
  const bySection = new Map<string, MergedRoadmapTask[]>();
  for (const t of visibleTasks) {
    const arr = bySection.get(t.section) ?? [];
    arr.push(t);
    bySection.set(t.section, arr);
  }

  const compMap = new Map<CompetencyId, CompetencyScore>(
    profile.competencies.map((c) => [c.id, c])
  );

  const list: TopicDeepDiagnostic[] = [];

  for (const [section, tasks] of bySection.entries()) {
    const meta: SectionMeta = SECTION_META[section] ?? {
      competencyId: 'project_interview',
      competencyShortLabel: 'Общее',
      interviewFrequency: 'Часто на тех. собесе',
      interviewFocus: 'Практическое владение задачами и разбор краевых случаев по теме.',
      commonFailTrap: 'Поверхностное решение без проверки граничных условий.',
      drillCategory: 'FSM & Конвейеры',
      topicCap: 3.2,
    };

    const comp = compMap.get(meta.competencyId);
    const totalTasks = tasks.length;
    let completedTasks = 0;
    let verified4of4Count = 0;
    let hardExpertTotal = 0;
    let hardExpertDone = 0;
    let reviewCount = 0;
    let overdueCount = 0;
    let notesCount = 0;
    let totalMinutes = 0;
    let completedMinutes = 0;
    let totalWeight = 0;
    let earnedWeight = 0;

    for (const t of tasks) {
      const w = DIFFICULTY_WEIGHT[t.difficulty] ?? 1.5;
      totalWeight += w;
      totalMinutes += t.minutes;
      if (t.difficulty === 'Hard' || t.difficulty === 'Expert') {
        hardExpertTotal += 1;
        if (t.done) hardExpertDone += 1;
      }
      if (t.review) reviewCount += 1;
      if (!t.done && t.effectiveIsoDate && t.effectiveIsoDate < todayIso) {
        overdueCount += 1;
      }
      if (t.done) {
        completedTasks += 1;
        completedMinutes += t.minutes;
        if (t.hasPersonalNote) notesCount += 1;
        if (t.checklistDoneCount === 4) {
          verified4of4Count += 1;
          earnedWeight += w;
        } else {
          earnedWeight += w * (0.8 + 0.2 * (t.checklistDoneCount / 4));
        }
      } else if (t.checklistDoneCount > 0) {
        earnedWeight += w * (0.15 * (t.checklistDoneCount / 4));
      }
    }

    const completionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const verified4of4Pct =
      completedTasks > 0 ? Math.round((verified4of4Count / completedTasks) * 100) : 0;
    const notesPct = completedTasks > 0 ? Math.round((notesCount / completedTasks) * 100) : 0;

    const weightedRatio = totalWeight > 0 ? Math.min(1, earnedWeight / totalWeight) : 0;
    const practiceTopicLevel = Math.round(weightedRatio * meta.topicCap * 10) / 10;

    // Allow modest baseline credit from parent competency self-level (capped so unverified self-rating never hides missing practice)
    const parentSelf = comp?.selfLevel ?? 0;
    const baselineCredit = Math.min(parentSelf * 0.45, meta.topicCap * 0.55);
    const topicLevel =
      Math.round(
        Math.min(5, Math.max(practiceTopicLevel, baselineCredit + (meta.topicCap - baselineCredit) * weightedRatio)) *
          10
      ) / 10;

    const drillStats = getDrillStatsForCategory(meta.drillCategory, drillProgress);
    const drillAttempted = drillStats.known + drillStats.shaky > 0;

    const honestTopicLevel = Math.min(topicLevel, practiceTopicLevel + 0.6);

    const chances = computeTopicOrSkillChances({
      honestLevel: honestTopicLevel,
      verified4of4Pct,
      completedTasks,
      hardExpertDone,
      hardExpertTotal,
      reviewCount,
      drillScoreRatio: drillStats.scoreRatio,
      drillAttempted,
    });

    const projectedJuniorAfterTopic = clampPct(
      Math.min(1, meta.topicCap / 2.95) * 68 + 18 + Math.round(drillStats.scoreRatio * 6),
      35,
      90
    );

    const bandForJunior = getBand(chances.junior, completedTasks, parentSelf);

    let honestBlocker = '';
    if (completedTasks === 0) {
      honestBlocker =
        parentSelf >= 2
          ? `В плане 0/${totalTasks} закрытых задач — опираетесь только на прежнюю базу, нужна проверка практикой.`
          : `Тема ещё не начата (0/${totalTasks} задач).`;
    } else if (completedTasks >= 3 && verified4of4Pct < 55) {
      honestBlocker = `Только ${verified4of4Pct}% закрытых задач прошли приёмку 4/4 — высокий риск пробелов на проверке.`;
    } else if (hardExpertTotal > 0 && hardExpertDone < Math.ceil(hardExpertTotal * 0.5)) {
      honestBlocker = `Слабо закрыты сложные задачи Hard/Expert (${hardExpertDone}/${hardExpertTotal}).`;
    } else if (reviewCount > 0) {
      honestBlocker = `${reviewCount} задач помечено «На повтор» — тема ещё не закреплена до автоматизма.`;
    } else if (completionPct < 75) {
      honestBlocker = `Пройдено ${completionPct}% темы — нужно дожать оставшиеся ${totalTasks - completedTasks} зад.`;
    } else if (drillStats.known < Math.ceil(drillStats.total * 0.5)) {
      honestBlocker = `Задачи закрыты хорошо, но прогоните устный блиц «${meta.drillCategory}» (${drillStats.known}/${drillStats.total}).`;
    } else {
      honestBlocker = 'Сильная подтверждённая тема — достаточно периодически освежать перед собесом.';
    }

    // Pick highest-impact next unfinished task (overdue -> earliest -> hardest)
    const nextPriorityTask =
      tasks
        .filter((t) => !t.done)
        .sort((a, b) => {
          const aOver = a.effectiveIsoDate && a.effectiveIsoDate < todayIso ? 0 : 1;
          const bOver = b.effectiveIsoDate && b.effectiveIsoDate < todayIso ? 0 : 1;
          if (aOver !== bOver) return aOver - bOver;
          if (a.effectiveIsoDate && b.effectiveIsoDate && a.effectiveIsoDate !== b.effectiveIsoDate) {
            return a.effectiveIsoDate.localeCompare(b.effectiveIsoDate);
          }
          return (DIFFICULTY_WEIGHT[b.difficulty] ?? 1.5) - (DIFFICULTY_WEIGHT[a.difficulty] ?? 1.5);
        })[0] ?? null;

    const minStageOrder = Math.min(...tasks.map((t) => t.stageOrder));
    const primaryStage = tasks.find((t) => t.stageOrder === minStageOrder)?.stage ?? tasks[0]?.stage ?? '';

    list.push({
      section,
      stage: primaryStage,
      stageOrder: minStageOrder,
      competencyId: meta.competencyId,
      competencyShortLabel: meta.competencyShortLabel,
      totalTasks,
      completedTasks,
      completionPct,
      verified4of4Count,
      verified4of4Pct,
      hardExpertTotal,
      hardExpertDone,
      reviewCount,
      overdueCount,
      notesCount,
      notesPct,
      totalMinutes,
      completedMinutes,
      topicLevel,
      topicCap: meta.topicCap,
      topicGradeLabel: getGradeLabelForLevel(topicLevel),
      passChanceIntern: chances.intern,
      passChanceJunior: chances.junior,
      passChanceJuniorPlus: chances.juniorPlus,
      projectedJuniorAfterTopic,
      bandForJunior,
      interviewFrequency: meta.interviewFrequency,
      interviewFocus: meta.interviewFocus,
      commonFailTrap: meta.commonFailTrap,
      honestBlocker,
      drillCategory: meta.drillCategory,
      drillKnown: drillStats.known,
      drillTotal: drillStats.total,
      nextPriorityTask,
    });
  }

  return list.sort((a, b) => {
    if (a.stageOrder !== b.stageOrder) return a.stageOrder - b.stageOrder;
    return b.totalTasks - a.totalTasks;
  });
}
