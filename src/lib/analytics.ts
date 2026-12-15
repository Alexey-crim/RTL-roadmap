import {
  BaseRoadmapTask,
  countChecklistDone,
  CustomTaskRecord,
  MergedRoadmapTask,
  normalizeChecklist,
  ROADMAP_END_ISO,
  ROADMAP_START_ISO,
  TaskOverride,
  TrackPreference,
} from '../types/roadmap';
import {
  addDaysToIso,
  deriveWeekFromIsoDate,
  extractCodeAndTitle,
  formatIsoToEnglishDate,
  getRuDayOfWeekFromIso,
  parseStageOrder,
} from './csvParser';

export function mergeTasksWithOverridesAndCustom(
  baseTasks: BaseRoadmapTask[],
  overrides: Record<string, TaskOverride>,
  customTasks: CustomTaskRecord[]
): MergedRoadmapTask[] {
  const mergedBase: MergedRoadmapTask[] = baseTasks.map((task) => {
    const ov = overrides[task.id];
    const done = ov ? ov.done : task.defaultDone;
    const review = ov ? ov.review : task.defaultReview;
    const personalNote = ov ? ov.personalNote : '';
    const checklist = normalizeChecklist(ov?.checklist);
    const customDueDate =
      ov?.customDueDate && /^\d{4}-\d{2}-\d{2}$/.test(ov.customDueDate)
        ? ov.customDueDate
        : '';

    const isRescheduled = Boolean(customDueDate && customDueDate !== task.isoDate);
    const effectiveIsoDate = customDueDate || task.isoDate;
    const effectiveDayOfWeek = isRescheduled
      ? getRuDayOfWeekFromIso(effectiveIsoDate)
      : task.dayOfWeek || getRuDayOfWeekFromIso(effectiveIsoDate);
    const derivedWeek = isRescheduled
      ? deriveWeekFromIsoDate(effectiveIsoDate)
      : { week: task.week, weekNumber: task.weekNumber };

    return {
      ...task,
      done,
      review,
      personalNote,
      hasPersonalNote: personalNote.trim().length > 0,
      checklist,
      checklistDoneCount: countChecklistDone(checklist),
      customDueDate,
      effectiveIsoDate,
      effectiveDayOfWeek,
      effectiveWeek: derivedWeek.week,
      effectiveWeekNumber: derivedWeek.weekNumber,
      isRescheduled,
      isCustom: false,
    };
  });

  const mergedCustom: MergedRoadmapTask[] = customTasks.map((ct, idx) => {
    const { code, cleanTitle } = extractCodeAndTitle(ct.title);
    const iso = ct.isoDate && /^\d{4}-\d{2}-\d{2}$/.test(ct.isoDate) ? ct.isoDate : null;
    const derivedWeek = deriveWeekFromIsoDate(iso);
    const dayOfWeek = getRuDayOfWeekFromIso(iso);
    const checklist = normalizeChecklist(ct.checklist);

    return {
      id: ct.id,
      rowIndex: 10000 + idx,
      title: ct.title,
      code,
      cleanTitle,
      branch: ct.branch,
      minutes: ct.minutes,
      dateRaw: formatIsoToEnglishDate(iso),
      isoDate: iso,
      dayOfWeek,
      roadmapNote: ct.roadmapNote,
      materialUrl: ct.materialUrl,
      defaultReview: false,
      week: derivedWeek.week,
      weekNumber: derivedWeek.weekNumber,
      section: ct.section,
      defaultDone: false,
      difficulty: ct.difficulty,
      stage: ct.stage,
      stageOrder: parseStageOrder(ct.stage),
      done: ct.done,
      review: ct.review,
      personalNote: ct.personalNote,
      hasPersonalNote: ct.personalNote.trim().length > 0,
      checklist,
      checklistDoneCount: countChecklistDone(checklist),
      customDueDate: '',
      effectiveIsoDate: iso,
      effectiveDayOfWeek: dayOfWeek,
      effectiveWeek: derivedWeek.week,
      effectiveWeekNumber: derivedWeek.weekNumber,
      isRescheduled: false,
      isCustom: true,
    };
  });

  return [...mergedBase, ...mergedCustom].sort((a, b) => {
    if (a.effectiveIsoDate && b.effectiveIsoDate) {
      if (a.effectiveIsoDate !== b.effectiveIsoDate) {
        return a.effectiveIsoDate.localeCompare(b.effectiveIsoDate);
      }
      return a.rowIndex - b.rowIndex;
    }
    if (a.effectiveIsoDate && !b.effectiveIsoDate) return -1;
    if (!a.effectiveIsoDate && b.effectiveIsoDate) return 1;
    return a.rowIndex - b.rowIndex;
  });
}

export function matchesTrackFilter(
  task: Pick<BaseRoadmapTask, 'branch'>,
  track: TrackPreference,
  includeReserve: boolean
): boolean {
  if (task.branch === 'Резерв') {
    return includeReserve;
  }
  if (track === 'all') return true;
  if (task.branch === 'Общая база') return true;
  if (track === 'cpu') return task.branch === 'Ветка А: CPU (RISC-V)';
  if (track === 'asic') return task.branch === 'Ветка Б: ASIC (GDSII)';
  return true;
}

export interface ProgressSummary {
  totalTasks: number;
  completedTasks: number;
  percentComplete: number;
  totalMinutes: number;
  completedMinutes: number;
  remainingMinutes: number;
  reviewCount: number;
  notesCount: number;
  checklistCompletedTasks: number;
  customTaskCount: number;
  plannedByTodayTasks: number;
  plannedByTodayMinutes: number;
  scheduleDeltaTasks: number;
  scheduleDeltaMinutes: number;
  overdueTasksCount: number;
  projectedFinishIso: string | null;
}

export function computeSummary(
  tasks: MergedRoadmapTask[],
  todayIso: string,
  dailyTargetMinutes: number
): ProgressSummary {
  let completedTasks = 0;
  let totalMinutes = 0;
  let completedMinutes = 0;
  let reviewCount = 0;
  let notesCount = 0;
  let checklistCompletedTasks = 0;
  let customTaskCount = 0;
  let plannedByTodayTasks = 0;
  let plannedByTodayMinutes = 0;
  let overdueTasksCount = 0;

  for (const t of tasks) {
    totalMinutes += t.minutes;
    if (t.done) {
      completedTasks += 1;
      completedMinutes += t.minutes;
    }
    if (t.review) reviewCount += 1;
    if (t.hasPersonalNote) notesCount += 1;
    if (t.checklistDoneCount === 4) checklistCompletedTasks += 1;
    if (t.isCustom) customTaskCount += 1;

    if (t.effectiveIsoDate) {
      if (t.effectiveIsoDate <= todayIso) {
        plannedByTodayTasks += 1;
        plannedByTodayMinutes += t.minutes;
      }
      if (!t.done && t.effectiveIsoDate < todayIso) {
        overdueTasksCount += 1;
      }
    }
  }

  const totalTasks = tasks.length;
  const percentComplete = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const remainingMinutes = Math.max(0, totalMinutes - completedMinutes);
  const scheduleDeltaTasks = completedTasks - plannedByTodayTasks;
  const scheduleDeltaMinutes = completedMinutes - plannedByTodayMinutes;

  // Estimate finish date using observed pace (or daily target fallback)
  let projectedFinishIso: string | null = null;
  if (remainingMinutes === 0) {
    projectedFinishIso = todayIso;
  } else {
    const startMs = Date.parse(`${ROADMAP_START_ISO}T00:00:00Z`);
    const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
    const elapsedDays = Math.max(1, Math.floor((todayMs - startMs) / 86_400_000) + 1);
    const observedDailyMin =
      completedMinutes > 0 && todayIso >= ROADMAP_START_ISO
        ? completedMinutes / elapsedDays
        : dailyTargetMinutes;
    const effectivePace = Math.max(20, observedDailyMin);
    const daysNeeded = Math.ceil(remainingMinutes / effectivePace);
    projectedFinishIso = addDaysToIso(todayIso, daysNeeded);
  }

  return {
    totalTasks,
    completedTasks,
    percentComplete,
    totalMinutes,
    completedMinutes,
    remainingMinutes,
    reviewCount,
    notesCount,
    checklistCompletedTasks,
    customTaskCount,
    plannedByTodayTasks,
    plannedByTodayMinutes,
    scheduleDeltaTasks,
    scheduleDeltaMinutes,
    overdueTasksCount,
    projectedFinishIso,
  };
}

export interface StageStats {
  stage: string;
  stageOrder: number;
  shortTitle: string;
  milestoneHint: string;
  total: number;
  completed: number;
  percent: number;
  totalMinutes: number;
  completedMinutes: number;
  remainingMinutes: number;
  reviewCount: number;
  firstWeek: string;
  lastWeek: string;
  firstIsoDate: string | null;
  lastIsoDate: string | null;
}

const STAGE_METADATA: Record<number, { shortTitle: string; milestoneHint: string }> = {
  1: { shortTitle: 'База RTL & Тайминги', milestoneHint: 'Н04 · Мини-сборка #1 (Verilator)' },
  2: { shortTitle: 'FSM, Конвейеры & CDC', milestoneHint: 'Н07 Skid Buffer · Н09 Async FIFO' },
  3: { shortTitle: 'AMBA, SVA & Баги', milestoneHint: 'Н13 Мини-сборка #3 · Н17 Выбор ветки' },
  4: { shortTitle: 'Специализация + Си', milestoneHint: 'Н18–20 CPU (RISC-V) или ASIC + C' },
  5: { shortTitle: 'Проект (GitHub)', milestoneHint: 'Н21–24 RV32I ядро или RTL-to-GDSII' },
  6: { shortTitle: 'Дожим под YADRO', milestoneHint: 'Н25–27 Лайвкодинг и Мок-собес' },
  99: { shortTitle: 'Резерв', milestoneHint: 'Дополнительные задачи по желанию' },
};

export function computeStageStats(tasks: MergedRoadmapTask[]): StageStats[] {
  const map = new Map<string, MergedRoadmapTask[]>();
  for (const t of tasks) {
    const list = map.get(t.stage) ?? [];
    list.push(t);
    map.set(t.stage, list);
  }

  return Array.from(map.entries())
    .map(([stage, list]) => {
      const order = list[0]?.stageOrder ?? 99;
      let completed = 0;
      let totalMinutes = 0;
      let completedMinutes = 0;
      let reviewCount = 0;
      const weekNums: number[] = [];
      const dates: string[] = [];

      for (const item of list) {
        totalMinutes += item.minutes;
        if (item.done) {
          completed += 1;
          completedMinutes += item.minutes;
        }
        if (item.review) reviewCount += 1;
        if (item.effectiveWeekNumber !== null) weekNums.push(item.effectiveWeekNumber);
        if (item.effectiveIsoDate) dates.push(item.effectiveIsoDate);
      }

      weekNums.sort((a, b) => a - b);
      dates.sort();

      const firstW =
        weekNums.length > 0 ? `Н${String(weekNums[0]).padStart(2, '0')}` : 'Резерв';
      const lastW =
        weekNums.length > 0
          ? `Н${String(weekNums[weekNums.length - 1]).padStart(2, '0')}`
          : 'Резерв';
      const meta = STAGE_METADATA[order] ?? {
        shortTitle: stage,
        milestoneHint: '',
      };

      return {
        stage,
        stageOrder: order,
        shortTitle: meta.shortTitle,
        milestoneHint: meta.milestoneHint,
        total: list.length,
        completed,
        percent: list.length > 0 ? Math.round((completed / list.length) * 100) : 0,
        totalMinutes,
        completedMinutes,
        remainingMinutes: Math.max(0, totalMinutes - completedMinutes),
        reviewCount,
        firstWeek: firstW,
        lastWeek: lastW,
        firstIsoDate: dates[0] ?? null,
        lastIsoDate: dates[dates.length - 1] ?? null,
      };
    })
    .sort((a, b) => a.stageOrder - b.stageOrder);
}

export interface WeekThemeMeta {
  shortTopic: string;
  topicTitle: string;
  focusDescription: string;
  cpuFocus?: string;
  asicFocus?: string;
}

const WEEK_THEMES: Record<number, WeekThemeMeta> = {
  1: {
    shortTopic: 'Комбинаторика и SV',
    topicTitle: 'Комбинаторика, синтез и база SystemVerilog',
    focusDescription:
      'Осваиваем always_comb, битовые операции, мультиплексоры, защиту от неявных защёлок (Implicit Latch) и разминку на HDLBits.',
  },
  2: {
    shortTopic: 'Арифметика и CLA',
    topicTitle: 'Быстрая арифметика, сумматоры и сдвиги',
    focusDescription:
      'Проектируем Adder-Subtractor, Carry Lookahead Adder (CLA), Barrel Shifter, следим за бюджетом задержки и знаковостью в SV.',
  },
  3: {
    shortTopic: 'Тайминги и сброс',
    topicTitle: 'Критический путь, триггеры и схемы сброса',
    focusDescription:
      'Разбираем Latch vs D-FF, always_ff, синхронный и асинхронный сброс, критический путь и регистры с сигналом разрешения (Enable).',
  },
  4: {
    shortTopic: 'Регистры и ловушки SV',
    topicTitle: 'Сдвиговые регистры, код Грея и ловушки SV',
    focusDescription:
      'Строим Universal Shift Register и счётчик Грея, закрываем ловушки blocking/non-blocking, packed/unpacked и первую мини-сборку.',
  },
  5: {
    shortTopic: 'Автоматы (FSM)',
    topicTitle: 'Синтезируемые конечные автоматы (FSM)',
    focusDescription:
      'Отрабатываем 2/3-always FSM, One-Hot кодирование, перекрывающийся детектор последовательностей и защиту от гонок в симуляции.',
  },
  6: {
    shortTopic: 'Generate, UART и ICG',
    topicTitle: 'Параметризация, периферия и Clock Gating',
    focusDescription:
      'Пишем APB GPIO, Back-to-Back UART TX, блоки generate, Count Leading Zeros и разбираем правильный Clock Gating (ICG).',
  },
  7: {
    shortTopic: 'Конвейер и CDC',
    topicTitle: 'Конвейеры Valid/Ready, Skid Buffer и CDC',
    focusDescription:
      'Собираем конвейерные стадии с backpressure/stall, синхронизатор импульсов CDC и переиспользуемый параметризованный RTL.',
  },
  8: {
    shortTopic: 'Ретайминг и Sync FIFO',
    topicTitle: 'Ретайминг под Fmax, арбитры и Sync FIFO',
    focusDescription:
      'Учимся разгонять частоту ручным ретаймингом, пишем конвейерный CRC, Fixed-Priority арбитр, регистровый файл и Sync FIFO.',
  },
  9: {
    shortTopic: 'ECC, CAM и Crossbar',
    topicTitle: 'Память ECC/CAM, Round-Robin и 4×4 Crossbar',
    focusDescription:
      'Реализуем SECDED ECC, Priority CAM (база кэшей/TLB), закрытый CDC Req/Ack, N-входовый Round-Robin арбитр и 4×4 Crossbar.',
  },
  10: {
    shortTopic: 'Async FIFO и шины',
    topicTitle: 'Асинхронный FIFO и фундамент шин',
    focusDescription:
      'Доводим Async FIFO (код Грея, флаги, синтез), переходим к SV-интерфейсам/modports, декодеру адресов и правилам порядка R/W.',
  },
  11: {
    shortTopic: 'Потоки и мини-проекты',
    topicTitle: 'Потоковый контроль и мини-проекты (Capstone)',
    focusDescription:
      'Собираем UART RX на APB и AXI-Stream Packet Filter, разбираем Credit-Based Flow Control, WRR и структуру TB-пакетов.',
  },
  12: {
    shortTopic: 'TB, Coverage и APB',
    topicTitle: 'Тестбенчи, Coverage и протокол APB',
    focusDescription:
      'Строим Out-of-Order Scoreboard, Clocking Blocks, первые Covergroup, APB Master Controller и регистровый CSR-блок.',
  },
  13: {
    shortTopic: 'AHB→APB и старт AXI',
    topicTitle: 'Мост AHB-to-APB, Cross Coverage и основы AXI4',
    focusDescription:
      'Делаем мост AHB→APB, Virtual Interface Driver, Illegal/Cross Coverage и начинаем каналы и правила рукопожатий AXI4.',
  },
  14: {
    shortTopic: 'Глубокий AXI4',
    topicTitle: 'Глубокий AXI4: Bursts, 4KB и Ordering',
    focusDescription:
      'Отрабатываем Register Slice, WRAP/INCR bursts, правило 4KB boundary, WSTRB, Same-ID ordering и Read Interleaving.',
  },
  15: {
    shortTopic: 'AXI Downsizer и SVA',
    topicTitle: 'AXI Read Downsizer и основы SVA-ассертов',
    focusDescription:
      'Пишем AXI Downsizer и осваиваем concurrent SVA: импликации |-> и |=>, защиту от Vacuous Pass и безопасный сброс disable iff.',
  },
  16: {
    shortTopic: 'SVA, Formal и баги',
    topicTitle: 'SVA для шин, Formal (BMC) и первые баги',
    focusDescription:
      'Пишем протокольные ассерты Valid/Ready, пробуем формальную верификацию (k-induction) и ищем баги сброса в FIFO и RAM.',
  },
  17: {
    shortTopic: 'Баг-хантинг AMBA',
    topicTitle: 'Глубокий баг-хантинг: арбитры, APB и AXI4',
    focusDescription:
      'Ищем и чиним starvation в арбитрах, back-to-back APB, гонки каналов AW/W, Out-of-Order ID и краевые кейсы BREADY.',
  },
  18: {
    shortTopic: 'DMA и выбор ветки',
    topicTitle: 'Баги CDC/DMA и старт специализации',
    focusDescription:
      'Закрываем баги Async FIFO и Scatter-Gather DMA, затем начинаем профильную ветку: RISC-V (CPU) или Low-Power / ASIC.',
    cpuFocus: 'Декодер инструкций, Immediate Generator и Single-Cycle RISC-V Datapath.',
    asicFocus: 'Анализ CDC/DMA багов и переход к Low-Power и ASIC-схемотехнике.',
  },
  19: {
    shortTopic: 'Конвейер / ICG',
    topicTitle: 'Специализация: Конвейер CPU или Clock Gating',
    focusDescription:
      'Углубляемся в профильную архитектуру выбранного направления и анализ производительности / энергопотребления.',
    cpuFocus: 'Forwarding Unit (ловушка x0), Hazard Unit, CPI-анализ и 2-bit Branch Predictor.',
    asicFocus: 'Иерархический Clock Gating, эффективность ICG и компромиссы PPA.',
  },
  20: {
    shortTopic: 'OoO / JTAG + Си',
    topicTitle: 'Специализация: OoO/Кэши или JTAG/DFT + Си',
    focusDescription:
      'Изучаем продвинутые архитектурные темы индустрии и связку аппаратуры с Embedded C.',
    cpuFocus: 'Введение в Out-of-Order (Register Renaming, ROB), VIPT Cache Aliasing и кэш-баги.',
    asicFocus: 'JTAG TAP Controller FSM, цепочки сканирования IR/DR, основы DFT и Embedded C.',
  },
  21: {
    shortTopic: 'Проект: Каркас',
    topicTitle: 'Портфельный проект: Спецификация и каркас',
    focusDescription:
      'Стартуем главный репозиторий на GitHub: архитектура, карта регистров/памяти, Makefile, Verilator и базовые модули.',
    cpuFocus: 'Спецификация RV32I, RegFile (x0=0), ALU, декодер и 5 стадий конвейера IF–WB.',
    asicFocus: 'Спецификация IP-блока (DMA/MAC), CSR на APB/AXI-Lite, FIFO и вычислительное ядро.',
  },
  22: {
    shortTopic: 'Проект: Интеграция',
    topicTitle: 'Проект: Интеграция, верификация и стресс-тесты',
    focusDescription:
      'Соединяем все блоки в рабочую систему, добавляем самопроверяющийся тестбенч, SVA через bind и проверяем Verilator -Wall.',
    cpuFocus: 'Forwarding/Hazard Unit, Load/Store, bare-metal прошивка на RISC-V GCC и Golden Model.',
    asicFocus: 'Интеграция CSR+FIFO+Core, ICG/DFT, Scoreboard, SVA и запуск OpenLane 2 (Sky130).',
  },
  23: {
    shortTopic: 'Проект: Кэш / GDSII',
    topicTitle: 'Проект: Продвинутые узлы и синтез',
    focusDescription:
      'Доводим проект до промышленного уровня: прогон эталонных тестов, синтез и проверка таймингов.',
    cpuFocus: 'Direct-Mapped I-Cache, 2-bit BHT, Timer/UART на APB, CSR и прогон riscv-tests.',
    asicFocus: 'Синтез Yosys (Sky130), SDC-констрейнты, OpenLane RTL-to-GDSII, STA и DRC/LVS.',
  },
  24: {
    shortTopic: 'Проект: Финал и питч',
    topicTitle: 'Проект: Отчёты, README и защита на собесе',
    focusDescription:
      'Чистим lint, снимаем метрики площади/таймингов, оформляем README как у сеньора и репетируем 10-минутную защиту.',
    cpuFocus: 'Yosys-метрики площади, оптимизация CPI, схема конвейера, CI и питч проекта.',
    asicFocus: 'Скриншоты GDSII в KLayout, Gate-Level Sim, отчёт STA, Makefile и питч проекта.',
  },
  25: {
    shortTopic: 'Лайвкодинг #1–3 и Си',
    topicTitle: 'Дожим под YADRO: Лайвкодинг #1–3, тайминги и Си',
    focusDescription:
      'Решаем типовые задачи с чистого листа: детектор фронта, делитель на 3/5, Sync FIFO, Skid Buffer, Setup/Hold и биты на C.',
  },
  26: {
    shortTopic: 'Мок-собес и отклик',
    topicTitle: 'Дожим: Лайвкодинг #4–5, AMBA, SVA и Мок-собес',
    focusDescription:
      'Пишем Round-Robin, Glitch-Free Mux и Async FIFO по памяти, прогоняем устный AMBA/SVA, обновляем резюме и проходим 90-мин мок.',
  },
  27: {
    shortTopic: 'Финал перед стартом',
    topicTitle: 'Финальный чек-лист и разгрузка перед собесами',
    focusDescription:
      'Спокойная проверка репозиториев, резюме и восстановление сил перед техническими интервью.',
  },
};

const RESERVE_WEEK_THEME: WeekThemeMeta = {
  shortTopic: 'Запасная практика',
  topicTitle: 'Резервный банк задач по желанию',
  focusDescription:
    'Дополнительные задачи на FSM, тестбенчи FIFO, поиск багов, AMBA (AXI/APB), SVA, SPI и UART для точечного усиления.',
};

export interface WeekStats {
  week: string;
  weekNumber: number | null;
  shortLabel: string;
  stage: string;
  stageOrder: number;
  shortTopic: string;
  topicTitle: string;
  focusDescription: string;
  cpuFocus?: string;
  asicFocus?: string;
  sections: string[];
  firstIsoDate: string | null;
  lastIsoDate: string | null;
  total: number;
  completed: number;
  percent: number;
  totalMinutes: number;
  completedMinutes: number;
  reviewCount: number;
  hasBranchSplit: boolean;
  tasks: MergedRoadmapTask[];
}

export function computeWeekStats(tasks: MergedRoadmapTask[]): WeekStats[] {
  const map = new Map<string, MergedRoadmapTask[]>();
  for (const t of tasks) {
    const list = map.get(t.effectiveWeek) ?? [];
    list.push(t);
    map.set(t.effectiveWeek, list);
  }

  return Array.from(map.entries())
    .map(([week, list]) => {
      let completed = 0;
      let totalMinutes = 0;
      let completedMinutes = 0;
      let reviewCount = 0;
      const dates: string[] = [];
      const sectionCounts = new Map<string, number>();

      for (const x of list) {
        totalMinutes += x.minutes;
        if (x.done) {
          completed += 1;
          completedMinutes += x.minutes;
        }
        if (x.review) reviewCount += 1;
        if (x.effectiveIsoDate) dates.push(x.effectiveIsoDate);
        if (x.section) {
          sectionCounts.set(x.section, (sectionCounts.get(x.section) ?? 0) + 1);
        }
      }
      dates.sort();

      const weekNum = list[0]?.effectiveWeekNumber ?? null;
      const hasCpu = list.some((x) => x.branch === 'Ветка А: CPU (RISC-V)');
      const hasAsic = list.some((x) => x.branch === 'Ветка Б: ASIC (GDSII)');

      const stageCounts = new Map<string, number>();
      for (const item of list) {
        stageCounts.set(item.stage, (stageCounts.get(item.stage) ?? 0) + 1);
      }
      let primaryStage = list[0]?.stage ?? '';
      let primaryStageOrder = list[0]?.stageOrder ?? 99;
      let maxCount = 0;
      for (const [st, cnt] of stageCounts.entries()) {
        if (cnt > maxCount) {
          maxCount = cnt;
          primaryStage = st;
          primaryStageOrder = parseStageOrder(st);
        }
      }

      const sections = Array.from(sectionCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([sec]) => sec);

      const theme: WeekThemeMeta =
        weekNum !== null && WEEK_THEMES[weekNum]
          ? WEEK_THEMES[weekNum]
          : weekNum === null
            ? RESERVE_WEEK_THEME
            : {
                shortTopic: sections[0] ?? primaryStage,
                topicTitle: sections.length > 0 ? sections.join(' · ') : primaryStage,
                focusDescription: `Основные темы недели: ${sections.join(', ') || primaryStage}.`,
              };

      return {
        week,
        weekNumber: weekNum,
        shortLabel: weekNum !== null ? `Н${String(weekNum).padStart(2, '0')}` : 'Резерв',
        stage: primaryStage,
        stageOrder: primaryStageOrder,
        shortTopic: theme.shortTopic,
        topicTitle: theme.topicTitle,
        focusDescription: theme.focusDescription,
        cpuFocus: theme.cpuFocus,
        asicFocus: theme.asicFocus,
        sections,
        firstIsoDate: dates[0] ?? null,
        lastIsoDate: dates[dates.length - 1] ?? null,
        total: list.length,
        completed,
        percent: list.length > 0 ? Math.round((completed / list.length) * 100) : 0,
        totalMinutes,
        completedMinutes,
        reviewCount,
        hasBranchSplit: hasCpu || hasAsic,
        tasks: list,
      };
    })
    .sort((a, b) => (a.weekNumber ?? 999) - (b.weekNumber ?? 999));
}

export interface DayGroup {
  key: string;
  isoDate: string | null;
  dayOfWeek: string;
  totalMinutes: number;
  completedMinutes: number;
  completedCount: number;
  tasks: MergedRoadmapTask[];
}

export function groupTasksByDay(tasks: MergedRoadmapTask[]): DayGroup[] {
  const map = new Map<string, MergedRoadmapTask[]>();
  for (const t of tasks) {
    const key = t.effectiveIsoDate ? `${t.effectiveIsoDate}` : 'unscheduled';
    const list = map.get(key) ?? [];
    list.push(t);
    map.set(key, list);
  }

  return Array.from(map.entries())
    .sort((a, b) => {
      if (a[0] === 'unscheduled') return 1;
      if (b[0] === 'unscheduled') return -1;
      return a[0].localeCompare(b[0]);
    })
    .map(([key, list]) => ({
      key,
      isoDate: list[0]?.effectiveIsoDate ?? null,
      dayOfWeek: list[0]?.effectiveDayOfWeek ?? '',
      totalMinutes: list.reduce((sum, item) => sum + item.minutes, 0),
      completedMinutes: list.reduce((sum, item) => sum + (item.done ? item.minutes : 0), 0),
      completedCount: list.filter((item) => item.done).length,
      tasks: list,
    }));
}

export interface SectionStats {
  section: string;
  total: number;
  completed: number;
  percent: number;
  totalMinutes: number;
  reviewCount: number;
  hardOrExpertCount: number;
  primaryStage: string;
}

export function computeSectionStats(tasks: MergedRoadmapTask[]): SectionStats[] {
  const map = new Map<string, MergedRoadmapTask[]>();
  for (const t of tasks) {
    const list = map.get(t.section) ?? [];
    list.push(t);
    map.set(t.section, list);
  }

  return Array.from(map.entries())
    .map(([section, list]) => {
      let completed = 0;
      let totalMinutes = 0;
      let reviewCount = 0;
      let hardOrExpertCount = 0;
      for (const x of list) {
        totalMinutes += x.minutes;
        if (x.done) completed += 1;
        if (x.review) reviewCount += 1;
        if (x.difficulty === 'Hard' || x.difficulty === 'Expert') hardOrExpertCount += 1;
      }
      return {
        section,
        total: list.length,
        completed,
        percent: list.length > 0 ? Math.round((completed / list.length) * 100) : 0,
        totalMinutes,
        reviewCount,
        hardOrExpertCount,
        primaryStage: list[0]?.stage ?? '',
      };
    })
    .sort((a, b) => b.total - a.total);
}

/**
 * Pace Chart Data: Cumulative Plan vs Actual across Weeks 01..27 (Dec 1, 2026 - May 31, 2027)
 */
export interface PaceWeekPoint {
  weekNumber: number;
  weekName: string;
  shortLabel: string;
  endIsoDate: string;
  plannedTasksCumulative: number;
  actualTasksCumulative: number;
  plannedHoursCumulative: number;
  actualHoursCumulative: number;
  weekPlannedTasks: number;
  weekCompletedTasks: number;
  weekPlannedHours: number;
  weekCompletedHours: number;
  isCurrentOrPast: boolean;
  isCurrentWeek: boolean;
}

export function computePaceSeries(
  tasks: MergedRoadmapTask[],
  todayIso: string
): {
  points: PaceWeekPoint[];
  currentWeekNumber: number;
  totalPlannedTasks: number;
  totalPlannedHours: number;
} {
  const weekBuckets = new Map<
    number,
    { plannedTasks: number; completedTasks: number; plannedMin: number; completedMin: number }
  >();

  for (let w = 1; w <= 27; w++) {
    weekBuckets.set(w, { plannedTasks: 0, completedTasks: 0, plannedMin: 0, completedMin: 0 });
  }

  for (const t of tasks) {
    if (t.effectiveWeekNumber === null) continue;
    const w = Math.max(1, Math.min(27, t.effectiveWeekNumber));
    const bucket = weekBuckets.get(w)!;
    bucket.plannedTasks += 1;
    bucket.plannedMin += t.minutes;
    if (t.done) {
      bucket.completedTasks += 1;
      bucket.completedMin += t.minutes;
    }
  }

  const todayWeek = deriveWeekFromIsoDate(todayIso).weekNumber ?? 1;
  const points: PaceWeekPoint[] = [];
  let cumPlannedTasks = 0;
  let cumActualTasks = 0;
  let cumPlannedMin = 0;
  let cumActualMin = 0;

  for (let w = 1; w <= 27; w++) {
    const b = weekBuckets.get(w)!;
    cumPlannedTasks += b.plannedTasks;
    cumActualTasks += b.completedTasks;
    cumPlannedMin += b.plannedMin;
    cumActualMin += b.completedMin;

    // Sunday of week w (Week 1 starts Monday 2026-11-30, so Sunday is +6 days)
    const endIso = addDaysToIso('2026-11-30', (w - 1) * 7 + 6);

    points.push({
      weekNumber: w,
      weekName: `Неделя ${String(w).padStart(2, '0')}`,
      shortLabel: `Н${String(w).padStart(2, '0')}`,
      endIsoDate: endIso > ROADMAP_END_ISO ? ROADMAP_END_ISO : endIso,
      plannedTasksCumulative: cumPlannedTasks,
      actualTasksCumulative: cumActualTasks,
      plannedHoursCumulative: Number((cumPlannedMin / 60).toFixed(1)),
      actualHoursCumulative: Number((cumActualMin / 60).toFixed(1)),
      weekPlannedTasks: b.plannedTasks,
      weekCompletedTasks: b.completedTasks,
      weekPlannedHours: Number((b.plannedMin / 60).toFixed(1)),
      weekCompletedHours: Number((b.completedMin / 60).toFixed(1)),
      isCurrentOrPast: w <= todayWeek,
      isCurrentWeek: w === todayWeek,
    });
  }

  return {
    points,
    currentWeekNumber: todayWeek,
    totalPlannedTasks: cumPlannedTasks,
    totalPlannedHours: Number((cumPlannedMin / 60).toFixed(1)),
  };
}

/**
 * 27-Week x 7-Day Activity & Load Heatmap Grid
 */
export type HeatmapCellStatus =
  | 'outside'
  | 'empty'
  | 'done_high'
  | 'done_med'
  | 'done_low'
  | 'partial'
  | 'overdue'
  | 'planned_high'
  | 'planned_low';

export interface HeatmapDayCell {
  isoDate: string;
  weekNumber: number;
  weekName: string;
  dayIndex: number; // 0 = Пн .. 6 = Вс
  dayOfWeek: string;
  inRange: boolean;
  isToday: boolean;
  isPast: boolean;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  totalMinutes: number;
  completedMinutes: number;
  status: HeatmapCellStatus;
  tasks: MergedRoadmapTask[];
}

const WEEKDAY_ORDER_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function computeHeatmapGrid(
  tasks: MergedRoadmapTask[],
  todayIso: string
): {
  weeks: HeatmapDayCell[][];
  monthMarkers: { weekIndex: number; label: string }[];
  activeDaysCount: number;
  fullyCompletedDaysCount: number;
} {
  const byDate = new Map<string, MergedRoadmapTask[]>();
  for (const t of tasks) {
    if (!t.effectiveIsoDate) continue;
    const list = byDate.get(t.effectiveIsoDate) ?? [];
    list.push(t);
    byDate.set(t.effectiveIsoDate, list);
  }

  const weeks: HeatmapDayCell[][] = [];
  const monthMarkers: { weekIndex: number; label: string }[] = [];
  const seenMonths = new Set<string>();
  const MONTH_LABELS: Record<string, string> = {
    '2026-12': 'Дек',
    '2027-01': 'Янв',
    '2027-02': 'Фев',
    '2027-03': 'Мар',
    '2027-04': 'Апр',
    '2027-05': 'Май',
  };

  let activeDaysCount = 0;
  let fullyCompletedDaysCount = 0;

  for (let w = 0; w < 27; w++) {
    const col: HeatmapDayCell[] = [];
    for (let d = 0; d < 7; d++) {
      const isoDate = addDaysToIso('2026-11-30', w * 7 + d);
      const inRange = isoDate >= ROADMAP_START_ISO && isoDate <= ROADMAP_END_ISO;
      const monthKey = isoDate.slice(0, 7);
      if (inRange && MONTH_LABELS[monthKey] && !seenMonths.has(monthKey)) {
        seenMonths.add(monthKey);
        monthMarkers.push({ weekIndex: w, label: MONTH_LABELS[monthKey] });
      }

      const dayTasks = byDate.get(isoDate) ?? [];
      const totalTasks = dayTasks.length;
      const completedTasks = dayTasks.filter((t) => t.done).length;
      const totalMinutes = dayTasks.reduce((s, t) => s + t.minutes, 0);
      const completedMinutes = dayTasks.reduce((s, t) => s + (t.done ? t.minutes : 0), 0);
      const isToday = isoDate === todayIso;
      const isPast = isoDate < todayIso;
      const overdueTasks = isPast ? totalTasks - completedTasks : 0;

      if (completedTasks > 0) activeDaysCount += 1;
      if (totalTasks > 0 && completedTasks === totalTasks) fullyCompletedDaysCount += 1;

      let status: HeatmapCellStatus = 'empty';
      if (!inRange && totalTasks === 0) {
        status = 'outside';
      } else if (totalTasks === 0) {
        status = 'empty';
      } else if (completedTasks === totalTasks) {
        if (completedMinutes >= 100) status = 'done_high';
        else if (completedMinutes >= 60) status = 'done_med';
        else status = 'done_low';
      } else if (completedTasks > 0) {
        status = 'partial';
      } else if (isPast) {
        status = 'overdue';
      } else {
        status = totalMinutes >= 95 ? 'planned_high' : 'planned_low';
      }

      col.push({
        isoDate,
        weekNumber: w + 1,
        weekName: `Неделя ${String(w + 1).padStart(2, '0')}`,
        dayIndex: d,
        dayOfWeek: WEEKDAY_ORDER_LABELS[d],
        inRange,
        isToday,
        isPast,
        totalTasks,
        completedTasks,
        overdueTasks,
        totalMinutes,
        completedMinutes,
        status,
        tasks: dayTasks,
      });
    }
    weeks.push(col);
  }

  return { weeks, monthMarkers, activeDaysCount, fullyCompletedDaysCount };
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function findActiveFocusWeek(weeks: WeekStats[], todayIso: string): string {
  const todayWeek = weeks.find(
    (w) =>
      w.firstIsoDate && w.lastIsoDate && todayIso >= w.firstIsoDate && todayIso <= w.lastIsoDate
  );
  if (todayWeek) return todayWeek.week;

  const firstIncomplete = weeks.find((w) => w.weekNumber !== null && w.completed < w.total);
  if (firstIncomplete) return firstIncomplete.week;

  return weeks[0]?.week ?? 'Неделя 01';
}

export function getNextFocusTasks(
  tasks: MergedRoadmapTask[],
  todayIso: string
): {
  label: string;
  isoDate: string | null;
  tasks: MergedRoadmapTask[];
  overdueTasks: MergedRoadmapTask[];
} {
  const scheduled = tasks.filter((t) => t.effectiveIsoDate !== null);
  const overdueTasks = scheduled.filter((t) => !t.done && t.effectiveIsoDate! < todayIso);
  const todayTasks = scheduled.filter((t) => t.effectiveIsoDate === todayIso);

  if (todayTasks.length > 0) {
    return {
      label: 'План на сегодня',
      isoDate: todayIso,
      tasks: todayTasks,
      overdueTasks,
    };
  }

  const firstIncomplete = scheduled.find((t) => !t.done && t.effectiveIsoDate! >= todayIso);
  if (firstIncomplete && firstIncomplete.effectiveIsoDate) {
    const dayTasks = scheduled.filter(
      (t) => t.effectiveIsoDate === firstIncomplete.effectiveIsoDate
    );
    return {
      label: 'Ближайший учебный день',
      isoDate: firstIncomplete.effectiveIsoDate,
      tasks: dayTasks,
      overdueTasks,
    };
  }

  return {
    label: 'Запланированные задачи закрыты',
    isoDate: null,
    tasks: [],
    overdueTasks,
  };
}
