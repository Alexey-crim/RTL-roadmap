import {
  COMPETENCY_IDS,
  CompetencyId,
  CustomTaskRecord,
  DEFAULT_CHECKLIST,
  Difficulty,
  MergedRoadmapTask,
  SkillRatingsMap,
  TrackBranch,
} from '../types/roadmap';
import { addDaysToIso } from './csvParser';

export type CareerGradeId =
  | 'start'
  | 'intern'
  | 'junior'
  | 'junior_plus'
  | 'middle'
  | 'senior';

export type SelectableGradeId = Exclude<CareerGradeId, 'start'>;

export interface CareerGradeDefinition {
  id: CareerGradeId;
  label: string;
  shortLabel: string;
  ringTitle: string;
  minScore: number;
  maxScore: number;
  ringValue: number; // position on 0..5 radial scale
  salaryMinK: number; // Moscow / SPb net, thousands RUB/month
  salaryMaxK: number;
  salaryLabel: string;
  shortSalaryLabel: string;
  marketSummary: string;
  coreFloor: number; // minimum on core RTL axes (timing, rtl_fsm_cdc, amba)
  targets: SkillRatingsMap;
}

export const SELECTABLE_GRADE_IDS: SelectableGradeId[] = [
  'intern',
  'junior',
  'junior_plus',
  'middle',
  'senior',
];

export const CAREER_GRADES: CareerGradeDefinition[] = [
  {
    id: 'start',
    label: 'Старт / Вуз',
    shortLabel: 'Старт',
    ringTitle: 'Старт',
    minScore: 0,
    maxScore: 1.4,
    ringValue: 1.0,
    salaryMinK: 0,
    salaryMaxK: 0,
    salaryLabel: 'Подготовка к отбору',
    shortSalaryLabel: 'подготовка',
    marketSummary:
      'Изучение цифровой логики, базового SystemVerilog и первых симуляций перед подачей на стажировку.',
    coreFloor: 0,
    targets: {
      digital_timing: 1.0,
      rtl_fsm_cdc: 0.9,
      amba_buses: 0.7,
      verification_sva: 0.7,
      debug_bugs: 0.7,
      specialization: 0.5,
      embedded_c: 0.9,
      project_interview: 0.7,
    },
  },
  {
    id: 'intern',
    label: 'Стажёр (YADRO Импульс)',
    shortLabel: 'Стажёр',
    ringTitle: 'Стажёр',
    minScore: 1.4,
    maxScore: 2.2,
    ringValue: 2.0,
    salaryMinK: 70,
    salaryMaxK: 95,
    salaryLabel: '70–95 тыс. ₽',
    shortSalaryLabel: '70–95к ₽',
    marketSummary:
      'Оплачиваемая стажировка (Москва / СПб, net). Нужны уверенный синтезируемый SV, FSM, базовый Linux/Git и понимание CPU.',
    coreFloor: 1.3,
    targets: {
      digital_timing: 2.0,
      rtl_fsm_cdc: 1.9,
      amba_buses: 1.4,
      verification_sva: 1.5,
      debug_bugs: 1.5,
      specialization: 1.2,
      embedded_c: 1.6,
      project_interview: 1.7,
    },
  },
  {
    id: 'junior',
    label: 'Junior RTL',
    shortLabel: 'Junior',
    ringTitle: 'Junior',
    minScore: 2.2,
    maxScore: 3.0,
    ringValue: 2.9,
    salaryMinK: 100,
    salaryMaxK: 150,
    salaryLabel: '100–150 тыс. ₽',
    shortSalaryLabel: '100–150к ₽',
    marketSummary:
      'Штатный Junior RTL в YADRO / Syntacore (Москва / СПб, net). Требуются FIFO, Skid Buffer, CDC, APB/AXI-Lite, SVA и чистый Verilator/Yosys.',
    coreFloor: 2.2,
    targets: {
      digital_timing: 2.8,
      rtl_fsm_cdc: 2.9,
      amba_buses: 2.6,
      verification_sva: 2.4,
      debug_bugs: 2.6,
      specialization: 2.4,
      embedded_c: 2.2,
      project_interview: 2.7,
    },
  },
  {
    id: 'junior_plus',
    label: 'Strong Junior / Junior+',
    shortLabel: 'Junior+',
    ringTitle: 'Junior+',
    minScore: 3.0,
    maxScore: 3.6,
    ringValue: 3.6,
    salaryMinK: 150,
    salaryMaxK: 200,
    salaryLabel: '150–200 тыс. ₽',
    shortSalaryLabel: '150–200к ₽',
    marketSummary:
      'Верхняя планка сильного трека (портфолио RV32I или ASIC GDSII, глубокий AXI4, Async FIFO с нуля, баг-хантинг и уверенный лайвкодинг).',
    coreFloor: 2.9,
    targets: {
      digital_timing: 3.3,
      rtl_fsm_cdc: 3.5,
      amba_buses: 3.3,
      verification_sva: 3.1,
      debug_bugs: 3.2,
      specialization: 3.2,
      embedded_c: 2.7,
      project_interview: 3.4,
    },
  },
  {
    id: 'middle',
    label: 'Middle RTL',
    shortLabel: 'Middle',
    ringTitle: 'Middle',
    minScore: 3.6,
    maxScore: 4.4,
    ringValue: 4.35,
    salaryMinK: 210,
    salaryMaxK: 320,
    salaryLabel: '210–320 тыс. ₽',
    shortSalaryLabel: '210–320к ₽',
    marketSummary:
      'Зона коммерческого опыта (2–4 года разработки SoC/CPU, Москва / СПб, net). Самостоятельные блоки, STA/SDC closure, Python/Tcl и PPA.',
    coreFloor: 3.6,
    targets: {
      digital_timing: 4.2,
      rtl_fsm_cdc: 4.3,
      amba_buses: 4.2,
      verification_sva: 3.9,
      debug_bugs: 4.1,
      specialization: 4.1,
      embedded_c: 3.5,
      project_interview: 4.1,
    },
  },
  {
    id: 'senior',
    label: 'Senior / Architect RTL',
    shortLabel: 'Senior',
    ringTitle: 'Senior',
    minScore: 4.4,
    maxScore: 5.01,
    ringValue: 5.0,
    salaryMinK: 330,
    salaryMaxK: 500,
    salaryLabel: '330–500+ тыс. ₽',
    shortSalaryLabel: '330–500к+ ₽',
    marketSummary:
      'Ведущий RTL-дизайнер / архитектор (5+ лет коммерческого опыта, реальные tape-out, сложные RISC-V ядра, кэш-когерентность, sign-off PPA).',
    coreFloor: 4.3,
    targets: {
      digital_timing: 4.8,
      rtl_fsm_cdc: 4.9,
      amba_buses: 4.8,
      verification_sva: 4.5,
      debug_bugs: 4.8,
      specialization: 4.8,
      embedded_c: 4.1,
      project_interview: 4.8,
    },
  },
];

export const GRADE_SKILL_REQUIREMENTS: Record<
  CompetencyId,
  Record<SelectableGradeId, string>
> = {
  digital_timing: {
    intern:
      'Комбинаторика vs последовательностная логика, блокирующие/неблокирующие присваивания, отсутствие защёлок, формулы Setup/Hold.',
    junior:
      'Расчёт Fmax с учётом Clock Skew и Jitter, асинхронный/синхронный сброс, ретайминг простых путей, чистый линт Verilator -Wall.',
    junior_plus:
      'Уверенный анализ критического пути в Yosys/STA, Time Borrowing, базовые SDC-ограничения и оптимизация комбинационной глубины.',
    middle:
      'Написание полных SDC (generated clocks, false/multicycle paths), чтение WNS/TNS отчётов и закрытие таймингов на уровне блока.',
    senior:
      'Глубокая PPA-оптимизация под техпроцесс, межблочный тайминг-бюджетинг, работа с физическим синтезом и sign-off STA.',
  },
  rtl_fsm_cdc: {
    intern:
      'Написание чистых Moore/Mealy FSM, детекторы фронта, счётчики и понимание природы метастабильности.',
    junior:
      'Sync FIFO, Skid Buffer (valid/ready без потери пропускной способности), Round-Robin арбитр, 2FF-синхронизатор.',
    junior_plus:
      'Async FIFO с кодом Грея с чистого листа + расчёт MTBF, 4×4 Crossbar, отсутствие глитчей на выходах и ресет-безопасность.',
    middle:
      'Многодоменные CDC-мосты (req/ack, MCP), глубокие конвейеры со сложным stall/flush, ретайминг и арбитраж QoS.',
    senior:
      'Архитектура высокочастотных конвейерных подсистем и интерконнектов с гарантированной пропускной способностью и низким энергопотреблением.',
  },
  amba_buses: {
    intern:
      'Понимание базового рукопожатия valid/ready, фаз транзакции APB и разницы между мастер/слейв портами.',
    junior:
      'Реализация APB CSR-блока с PSTRB/PSLVERR, AXI4-Lite Slave, знание 5 каналов AXI4 и правил отсутствия циклических зависимостей.',
    junior_plus:
      'AXI4 INCR/WRAP bursts, правило 4KB boundary, WSTRB, Outstanding transactions, Same-ID ordering и AHB-to-APB мост.',
    middle:
      'AXI Read/Write Downsizer, Narrow Transfers, Interleaving, Out-of-Order ответы, кредитный flow control и мосты между доменами.',
    senior:
      'Проектирование когерентных шин (ACE/CHI), NoC-маршрутизаторов и высоконагруженных DMA-контроллеров SoC.',
  },
  verification_sva: {
    intern:
      'Простой самопроверяющийся тестбенч в Verilator/Icarus, просмотр волн в GTKWave и базовые immediate assert.',
    junior:
      'SystemVerilog тестбенч с очередями, fork-join, watchdog, concurrent SVA (|->, |=>, disable iff) и базовый covergroup.',
    junior_plus:
      'Out-of-Order Scoreboard, привязка SVA через bind, проверка протоколов valid/ready и FIFO, понимание Vacuous Pass, базовый Formal.',
    middle:
      'Переиспользуемые SV-мониторы и драйверы на virtual interfaces, cross-coverage, формальное доказательство (k-induction) для ключевых узлов.',
    senior:
      'Построение верификационной стратегии на уровне подсистемы, тесная работа с DV/UVM-командой и sign-off по функциональному покрытию.',
  },
  debug_bugs: {
    intern:
      'Поиск простых ошибок разрядности, переполнения, off-by-one в счётчиках и защёлок по предупреждениям симулятора.',
    junior:
      'Отладка краевых кейсов FIFO (full/empty + одновременные R/W), глитчей арбитра и побочных эффектов в wait-state APB.',
    junior_plus:
      'Поиск гонок AW/W в AXI4, starvation в арбитрах, расхождений симуляции и синтеза, системный разбор длинных дампов волн.',
    middle:
      'Быстрая локализация редких CDC-гонок, out-of-order ID конфликтов, багов когерентности и проблем сброса под нагрузкой.',
    senior:
      'Root-cause анализ пост-синтезных (gate-level) и кремниевых (bring-up) багов, введение защитных инвариантов в архитектуру.',
  },
  specialization: {
    intern:
      'Базовое понимание архитектуры RISC-V (RV32I) или общего маршрута проектирования ASIC (RTL → синтез → топология).',
    junior:
      'Реализация базового 5-ступенчатого конвейера с Forwarding/Hazard или базовых узлов ASIC (ICG, Clock Mux, делители частоты).',
    junior_plus:
      'Законченный CPU (RV32I + I-Cache + BHT + CSR + riscv-tests) либо законченный ASIC-блок через OpenLane 2 (GDSII + JTAG/DFT).',
    middle:
      'Кэш-когерентность (MESI), атомики, branch prediction / Power Gating, Isolation/Level Shifters, Scan DRC и MBIST на реальных проектах.',
    senior:
      'Архитектура коммерческих Out-of-Order процессорных ядер или full-chip ASIC/SoC интеграция с полным циклом до tape-out.',
  },
  embedded_c: {
    intern:
      'Битовые операции, маски, сдвиги, знаковость и работа с указателями в C.',
    junior:
      'Чтение/запись MMIO-регистров, правильное использование volatile/const, выравнивание структур и написание простых C-тестов для RTL.',
    junior_plus:
      'Bare-metal startup, базовый linker script, обработка прерываний и самопроверяющаяся прошивка для проверки своего CPU/CSR.',
    middle:
      'Написание эталонных C/C++ golden-моделей (DPI-C / Verilator), работа с DMA, барьерами памяти и отладка HW/SW интерфейса.',
    senior:
      'Совместная HW/SW-оптимизация (co-design), системная архитектура драйверов, кэшей и низкоуровневого firmware.',
  },
  project_interview: {
    intern:
      'Аккуратный GitHub с учебным проектом, воспроизводимый Makefile и умение объяснить каждую строчку своего RTL.',
    junior:
      'Лайвкодинг базовых узлов (FSM, Sync FIFO, делитель на 3) с чистого листа и чистый проект с тестами и README.',
    junior_plus:
      'Сильный портфельный проект (CI, Verilator -Wall, Yosys, графики/волны) + уверенный лайвкодинг Async FIFO, Skid Buffer и арбитра на время.',
    middle:
      'Защита архитектурных компромиссов (PPA, критический путь, верификация), ревью чужого RTL и уверенное прохождение всех секций интервью.',
    senior:
      'Проектирование систем на доске с нуля (system design), менторство, архитектурные спецификации и техническое лидерство.',
  },
};

export type MarketBoostPackId = 'sdc_sta' | 'python_tcl';

export interface MarketBoostTaskBlueprint {
  id: string;
  title: string;
  branch: TrackBranch;
  minutes: number;
  dayOffset: number;
  stage: string;
  section: string;
  difficulty: Difficulty;
  roadmapNote: string;
  materialUrl: string;
}

export interface MarketBoostPack {
  id: MarketBoostPackId;
  shortLabel: string;
  title: string;
  subtitle: string;
  whyImportant: string;
  targetGrades: string;
  salaryImpactHint: string;
  angleDeg: number; // placement angle on outer perimeter of the volumetric map
  tasks: MarketBoostTaskBlueprint[];
}

export const MARKET_BOOST_PACKS: MarketBoostPack[] = [
  {
    id: 'sdc_sta',
    shortLabel: 'SDC & STA',
    title: 'Практика SDC и STA-отчёты',
    subtitle: 'Усиление до уровня Junior+ / Middle',
    whyImportant:
      'В основном CSV упор сделан на теорию таймингов, но на реальных задачах YADRO нужно писать SDC-констрейнты и читать WNS/TNS отчёты OpenSTA.',
    targetGrades: 'Junior+ · Middle',
    salaryImpactHint: 'Усиливает ось «База и STA» и закрывает главный пробел для ASIC/SoC',
    angleDeg: -135,
    tasks: [
      {
        id: 'boost_sdc_1',
        title: '[SDC-1] Базовый SDC: create_clock, input/output delay и uncertainty',
        branch: 'Общая база',
        minutes: 60,
        dayOffset: 2,
        stage: '4. Специализация + Си',
        section: 'G1-G8',
        difficulty: 'Medium',
        roadmapNote:
          'Написать рабочий файл constraints.sdc для синхронного модуля: create_clock, set_clock_uncertainty, set_input_delay, set_output_delay и проверить синтаксис в OpenSTA.',
        materialUrl: 'https://openroad.readthedocs.io/en/latest/main/src/sta/README.html',
      },
      {
        id: 'boost_sdc_2',
        title: '[SDC-2] Исключения STA: false_path, multicycle_path и clock_groups',
        branch: 'Общая база',
        minutes: 75,
        dayOffset: 5,
        stage: '4. Специализация + Си',
        section: 'G1-G8',
        difficulty: 'Hard',
        roadmapNote:
          'Настроить SDC для Async FIFO и 2-тактового умножителя: set_clock_groups -asynchronous, set_max_delay -datapath_only, set_multicycle_path для setup и hold.',
        materialUrl: 'https://openroad.readthedocs.io/en/latest/main/src/sta/README.html',
      },
      {
        id: 'boost_sdc_3',
        title: '[SDC-3] Чтение Timing Report: разбор WNS, TNS, Setup/Hold slack',
        branch: 'Общая база',
        minutes: 60,
        dayOffset: 9,
        stage: '4. Специализация + Си',
        section: 'G1-G8',
        difficulty: 'Medium',
        roadmapNote:
          'Прогнать синтез Yosys + OpenSTA (Sky130), разобрать report_checks -path_delay min/max, выписать launch/capture path, fanout и причину нарушения slack.',
        materialUrl: 'https://openlane2.readthedocs.io/en/latest/',
      },
      {
        id: 'boost_sdc_4',
        title: '[SDC-4] Timing Closure: ретайминг и разбиение критического пути',
        branch: 'Общая база',
        minutes: 90,
        dayOffset: 13,
        stage: '4. Специализация + Си',
        section: 'G1-G8',
        difficulty: 'Hard',
        roadmapNote:
          'Умышленно зажать частоту в SDC до отрицательного WNS, затем устранить нарушение через конвейеризацию/балансировку дерева и подтвердить положительный slack.',
        materialUrl: 'https://openlane2.readthedocs.io/en/latest/',
      },
    ],
  },
  {
    id: 'python_tcl',
    shortLabel: 'Python / Tcl',
    title: 'Скриптинг EDA: Python и Tcl',
    subtitle: 'Усиление до уровня Middle RTL',
    whyImportant:
      'В промышленном маршруте RTL на Linux скрипты на Tcl управляют синтезом и STA, а Python генерирует тест-векторы, золотые модели и парсит логи регрессий.',
    targetGrades: 'Junior+ · Middle',
    salaryImpactHint: 'Усиливает инженерную автоматизацию и готовность к реальному EDA-стеку',
    angleDeg: 45,
    tasks: [
      {
        id: 'boost_eda_1',
        title: '[EDA-1] Базовый Tcl для EDA: переменные, списки, циклы и скрипт Yosys/STA',
        branch: 'Общая база',
        minutes: 60,
        dayOffset: 3,
        stage: '4. Специализация + Си',
        section: 'Собес & Си',
        difficulty: 'Medium',
        roadmapNote:
          'Освоить базовый синтаксис Tcl (set, foreach, proc, lsearch, regexp) и написать параметризуемый Tcl-скрипт запуска синтеза и отчёта по площади/таймингам.',
        materialUrl: 'https://www.tcl-lang.org/man/tcl8.6/tutorial/tcltutorial.html',
      },
      {
        id: 'boost_eda_2',
        title: '[EDA-2] Python Golden Model: генератор тест-векторов и проверка RTL',
        branch: 'Общая база',
        minutes: 75,
        dayOffset: 7,
        stage: '4. Специализация + Си',
        section: 'Собес & Си',
        difficulty: 'Medium',
        roadmapNote:
          'Написать Python-скрипт, который генерирует случайные входные транзакции (hex/csv), считает эталонный выход для ALU/FIFO/фильтра и сверяет вывод симуляции Verilator.',
        materialUrl: 'https://docs.cocotb.org/en/stable/',
      },
      {
        id: 'boost_eda_3',
        title: '[EDA-3] Python-парсер логов: сводка lint, coverage и WNS/TNS',
        branch: 'Общая база',
        minutes: 60,
        dayOffset: 11,
        stage: '4. Специализация + Си',
        section: 'Собес & Си',
        difficulty: 'Medium',
        roadmapNote:
          'Написать CLI-скрипт на Python для автоматического разбора логов Verilator --lint-only и Yosys/OpenSTA с генерацией чистой таблицы предупреждений и таймингов.',
        materialUrl: 'https://verilator.org/guide/latest/',
      },
      {
        id: 'boost_eda_4',
        title: '[EDA-4] Автоматизация регрессии: Makefile + Python + cocotb / Verilator',
        branch: 'Общая база',
        minutes: 90,
        dayOffset: 15,
        stage: '5. Проект (GitHub)',
        section: 'Собес & Си',
        difficulty: 'Hard',
        roadmapNote:
          'Собрать единую команду make regress, запускающую набор симуляций с разными seed, линт и проверку артефактов с ненулевым exit-кодом при любой ошибке.',
        materialUrl: 'https://docs.cocotb.org/en/stable/',
      },
    ],
  },
];

export interface BoostPackStatus {
  pack: MarketBoostPack;
  totalCount: number;
  addedCount: number;
  completedCount: number;
  isFullyAdded: boolean;
  missingBlueprints: MarketBoostTaskBlueprint[];
  existingTasks: MergedRoadmapTask[];
}

export function computeBoostPackStatuses(allTasks: MergedRoadmapTask[]): BoostPackStatus[] {
  const byId = new Map<string, MergedRoadmapTask>();
  for (const t of allTasks) {
    byId.set(t.id, t);
  }

  return MARKET_BOOST_PACKS.map((pack) => {
    const existingTasks: MergedRoadmapTask[] = [];
    const missingBlueprints: MarketBoostTaskBlueprint[] = [];

    for (const bp of pack.tasks) {
      const found = byId.get(bp.id);
      if (found) {
        existingTasks.push(found);
      } else {
        missingBlueprints.push(bp);
      }
    }

    const completedCount = existingTasks.filter((t) => t.done).length;
    return {
      pack,
      totalCount: pack.tasks.length,
      addedCount: existingTasks.length,
      completedCount,
      isFullyAdded: missingBlueprints.length === 0,
      missingBlueprints,
      existingTasks,
    };
  });
}

export function buildBoostCustomTaskRecords(
  blueprints: MarketBoostTaskBlueprint[],
  todayIso: string
): CustomTaskRecord[] {
  const now = Date.now();
  return blueprints.map((bp, idx) => ({
    id: bp.id,
    title: bp.title,
    branch: bp.branch,
    minutes: bp.minutes,
    isoDate: addDaysToIso(todayIso, bp.dayOffset),
    stage: bp.stage,
    section: bp.section,
    difficulty: bp.difficulty,
    roadmapNote: bp.roadmapNote,
    materialUrl: bp.materialUrl,
    done: false,
    review: false,
    personalNote: '',
    checklist: { ...DEFAULT_CHECKLIST },
    updatedAtMs: now + idx,
  }));
}

export interface CareerStanding {
  rawAverage: number;
  effectiveScore: number;
  coreMin: number;
  grade: CareerGradeDefinition;
  nextGrade: CareerGradeDefinition | null;
  salaryMinK: number;
  salaryMaxK: number;
  salaryPointK: number;
  salaryDisplay: string;
  bottleneckSkillId: CompetencyId | null;
  bottleneckCapped: boolean;
}

const CORE_RTL_AXES: CompetencyId[] = ['digital_timing', 'rtl_fsm_cdc', 'amba_buses'];

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function roundTo5(v: number): number {
  return Math.round(v / 5) * 5;
}

export function formatSalaryRangeRu(minK: number, maxK: number, isSeniorPlus = false): string {
  if (maxK <= 0) return 'Подготовка к отбору';
  if (isSeniorPlus) return `${minK}–${maxK}+ тыс. ₽`;
  return `${minK}–${maxK} тыс. ₽`;
}

export function evaluateCareerStanding(
  scores: SkillRatingsMap,
  boostBonus = 0
): CareerStanding {
  const values = COMPETENCY_IDS.map((id) => Math.max(0, Math.min(5, scores[id] ?? 0)));
  const rawAverage = round2(values.reduce((s, v) => s + v, 0) / (values.length || 1));

  let coreMin = 5;
  let coreMinId: CompetencyId = 'digital_timing';
  for (const id of CORE_RTL_AXES) {
    const val = Math.max(0, Math.min(5, scores[id] ?? 0));
    if (val < coreMin) {
      coreMin = val;
      coreMinId = id;
    }
  }

  // Honest bottleneck rule: severe lag on core RTL axes dampens career grade readiness
  const gap = Math.max(0, rawAverage - coreMin);
  const bottleneckPenalty = gap > 0.8 ? (gap - 0.8) * 0.35 : 0;
  const effectiveScore = round2(
    Math.max(0, Math.min(5, rawAverage - bottleneckPenalty + Math.min(0.18, boostBonus)))
  );

  // Match grade
  let matchedIndex = 0;
  for (let i = 0; i < CAREER_GRADES.length; i++) {
    const g = CAREER_GRADES[i];
    if (effectiveScore >= g.minScore) {
      matchedIndex = i;
    }
  }

  // Also ensure core floor is met for Middle/Senior
  let bottleneckCapped = bottleneckPenalty > 0.1;
  while (matchedIndex > 1 && coreMin < CAREER_GRADES[matchedIndex].coreFloor - 0.45) {
    matchedIndex -= 1;
    bottleneckCapped = true;
  }

  const grade = CAREER_GRADES[matchedIndex];
  const nextGrade =
    matchedIndex < CAREER_GRADES.length - 1 ? CAREER_GRADES[matchedIndex + 1] : null;

  // Interpolate salary within matched grade's Moscow/SPb net band
  let salaryMinK = grade.salaryMinK;
  let salaryMaxK = grade.salaryMaxK;
  let salaryPointK = 0;

  if (grade.salaryMaxK > 0) {
    const span = Math.max(0.1, grade.maxScore - grade.minScore);
    const frac = Math.max(0, Math.min(1, (effectiveScore - grade.minScore) / span));
    const width = grade.salaryMaxK - grade.salaryMinK;
    salaryPointK = roundTo5(grade.salaryMinK + width * frac);
    const halfSpread = Math.max(10, roundTo5(width * 0.28));
    salaryMinK = Math.max(grade.salaryMinK, roundTo5(salaryPointK - halfSpread));
    salaryMaxK = Math.min(grade.salaryMaxK, roundTo5(salaryPointK + halfSpread));
    if (salaryMaxK <= salaryMinK) {
      salaryMinK = grade.salaryMinK;
      salaryMaxK = grade.salaryMaxK;
    }
  }

  // Identify weakest overall competency for bottleneck guidance
  let weakestOverallId: CompetencyId = coreMinId;
  let weakestOverallVal = 6;
  for (const id of COMPETENCY_IDS) {
    const v = scores[id] ?? 0;
    if (v < weakestOverallVal) {
      weakestOverallVal = v;
      weakestOverallId = id;
    }
  }

  return {
    rawAverage,
    effectiveScore,
    coreMin: round2(coreMin),
    grade,
    nextGrade,
    salaryMinK,
    salaryMaxK,
    salaryPointK,
    salaryDisplay: formatSalaryRangeRu(salaryMinK, salaryMaxK, grade.id === 'senior'),
    bottleneckSkillId: effectiveScore < 4.9 ? (bottleneckCapped ? coreMinId : weakestOverallId) : null,
    bottleneckCapped,
  };
}

export interface TargetGradeReadiness {
  grade: CareerGradeDefinition;
  readinessPercent: number;
  passedAxesCount: number;
  totalAxesCount: number;
  blockingAxes: { id: CompetencyId; current: number; required: number; deficit: number }[];
  isReady: boolean;
}

export function evaluateTargetGradeReadiness(
  scores: SkillRatingsMap,
  targetGradeId: SelectableGradeId
): TargetGradeReadiness {
  const grade =
    CAREER_GRADES.find((g) => g.id === targetGradeId) ?? CAREER_GRADES[2];

  let ratioSum = 0;
  let passedAxesCount = 0;
  const blockingAxes: { id: CompetencyId; current: number; required: number; deficit: number }[] =
    [];

  for (const id of COMPETENCY_IDS) {
    const current = Math.max(0, Math.min(5, scores[id] ?? 0));
    const required = grade.targets[id];
    const ratio = required > 0 ? Math.min(1, current / required) : 1;
    ratioSum += ratio;
    const deficit = round2(Math.max(0, required - current));
    if (deficit <= 0.05) {
      passedAxesCount += 1;
    } else {
      blockingAxes.push({ id, current: round2(current), required, deficit });
    }
  }

  blockingAxes.sort((a, b) => b.deficit - a.deficit);
  const readinessPercent = Math.round((ratioSum / COMPETENCY_IDS.length) * 100);

  return {
    grade,
    readinessPercent,
    passedAxesCount,
    totalAxesCount: COMPETENCY_IDS.length,
    blockingAxes,
    isReady: blockingAxes.length === 0,
  };
}

export function getGradeById(id: CareerGradeId): CareerGradeDefinition {
  return CAREER_GRADES.find((g) => g.id === id) ?? CAREER_GRADES[0];
}
