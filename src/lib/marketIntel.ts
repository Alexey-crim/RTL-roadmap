import { MergedRoadmapTask, ROADMAP_END_ISO, SkillRatingsMap } from '../types/roadmap';
import { EngineeringLevelProfile } from './levelAnalytics';
import { BoostPackStatus, evaluateCareerStanding } from './careerGrades';

export type MarketNewsTopic = 'all' | 'yadro_riscv' | 'hiring_salaries' | 'eda_tools';

export interface MarketNewsItem {
  id: string;
  title: string;
  category: string;
  topic: Exclude<MarketNewsTopic, 'all'>;
  dateLabel: string;
  summary: string;
  honestTakeaway: string;
  sourceLabel: string;
  sourceUrl?: string;
}

export interface GroundedSourceLink {
  title: string;
  url: string;
}

export interface LiveMarketNewsPayload {
  topic: MarketNewsTopic;
  updatedAtIso: string;
  summary: string;
  items: {
    title: string;
    category: string;
    dateLabel: string;
    summary: string;
    honestTakeaway: string;
  }[];
  sources: GroundedSourceLink[];
  cached: boolean;
}

export interface EmployerDossier {
  id: string;
  name: string;
  cities: string;
  focus: string;
  entryDoor: string;
  seasonWindow: string;
  salaryNet: string;
  honestBar: string;
}

export interface EntryPathReality {
  id: 'asic_rtl' | 'fpga' | 'dv_uvm';
  role: string;
  entryDifficulty: string;
  demandLevel: string;
  juniorSalaryNet: string;
  roadmapFitPercent: number;
  whatRoadmapCovers: string;
  whatIsMissing: string;
  honestAdvice: string;
}

export type ApplicationStage =
  | 'planned'
  | 'applied'
  | 'test_task'
  | 'tech_interview'
  | 'offer'
  | 'rejected';

export interface JobApplicationItem {
  id: string;
  company: string;
  role: string;
  stage: ApplicationStage;
  dateIso: string;
  salaryTarget: string;
  postMortemNote: string;
}

export type MockInterviewOutcome = 'clean' | 'hints' | 'failed';

export interface MockInterviewEntry {
  id: string;
  dateIso: string;
  topic: string;
  durationMin: number;
  outcome: MockInterviewOutcome;
  weakSpots: string;
}

export interface PortfolioCheckItem {
  id: string;
  title: string;
  detail: string;
  whyInterviewersCare: string;
}

export interface CareerTrackingStore {
  applications: JobApplicationItem[];
  mockInterviews: MockInterviewEntry[];
  portfolioChecks: Record<string, boolean>;
}

export interface HonestHiringOddsItem {
  id: 'intern' | 'fpga_junior' | 'rtl_junior' | 'rtl_middle';
  label: string;
  salaryRange: string;
  probabilityPercent: number;
  verdict: string;
  keyBlocker: string;
}

export interface HonestAuditFlag {
  id: string;
  severity: 'critical' | 'warning' | 'ok';
  title: string;
  detail: string;
  actionHint?: string;
}

export interface HonestReadinessAudit {
  completedTasks: number;
  totalTasks: number;
  verified4of4Count: number;
  checkboxOnlyCount: number;
  verificationIntegrityPercent: number;
  notesCoveragePercent: number;
  hardExpertTotal: number;
  hardExpertDone: number;
  hardExpertVerified: number;
  inflatedSelfAxes: { id: string; shortLabel: string; selfLevel: number; autoLevel: number }[];
  activeDaysLast14: number;
  currentStreakDays: number;
  actualTasksPerWeek: number;
  requiredTasksPerWeek: number;
  honestFinishIso: string | null;
  honestFinishNote: string;
  portfolioDoneCount: number;
  portfolioTotalCount: number;
  mockCount: number;
  mockCleanRatePercent: number | null;
  applicationsTotal: number;
  interviewsCount: number;
  offersCount: number;
  overallHonestScore: number; // 0..100 honest hiring discipline index
  hiringOdds: HonestHiringOddsItem[];
  flags: HonestAuditFlag[];
}

export const PORTFOLIO_CHECKLIST_ITEMS: PortfolioCheckItem[] = [
  {
    id: 'pf_repo_make',
    title: 'Публичный GitHub-репозиторий с чистым Makefile и README',
    detail: 'Один запуск `make sim` собирает проект, прогоняет тесты и выводит PASS/FAIL без ручных танцев.',
    whyInterviewersCare: 'Тимлид тратит 3 минуты на просмотр GitHub: если код не запускается одной командой, дальше его не смотрят.',
  },
  {
    id: 'pf_verilator_wall',
    title: 'Verilator --lint-only -Wall — 0 предупреждений',
    detail: 'Нет неявных защёлок, несовпадений разрядности, гонок blocking/non-blocking и неиспользуемых сигналов.',
    whyInterviewersCare: 'Базовая инженерная гигиена: грязный lint сразу выдаёт уровень «курсовой в вузе».',
  },
  {
    id: 'pf_yosys_synth',
    title: 'Отчёт синтеза Yosys / OpenLane (ячейки, критический путь, 0 latches)',
    detail: 'Приложены статистика по вентилям/триггерам, анализ критического пути и частотная оценка.',
    whyInterviewersCare: 'Показывает, что вы мыслите железом (схемой и таймингами), а не «софтом на Verilog».',
  },
  {
    id: 'pf_waves_arch',
    title: 'Блок-схемы (pipeline/CDC/FSM) + разбор волн GTKWave в README',
    detail: 'Понятные диаграммы архитектуры и скриншоты временных диаграмм с пояснением граничных кейсов (stall, flush, backpressure).',
    whyInterviewersCare: 'На собеседовании просят объяснить архитектуру своего проекта — схемы экономят половину времени и доказывают авторство.',
  },
  {
    id: 'pf_ci_tests',
    title: 'Автотесты (SV / cocotb / riscv-tests) в GitHub Actions CI',
    detail: 'Самопроверяемый тестбенч со scoreboard, corner cases и зелёной историей прогонов в CI.',
    whyInterviewersCare: 'Отличает сильного Junior от большинства выпускников, у которых тестирование ограничивается глазным просмотром 5 тактов.',
  },
  {
    id: 'pf_oral_defense',
    title: 'Отрепетирована 10-минутная защита проекта вслух (trade-offs и баги)',
    detail: 'Умеете без шпаргалки ответить: где критический путь, как обработан reset/CDC, какой баг ловили дольше всего.',
    whyInterviewersCare: 'Если кандидат плавает в собственном проекте, интервьюеры мгновенно подозревают списанный код.',
  },
];

export const APPLICATION_STAGE_META: Record<
  ApplicationStage,
  { label: string; colorClass: string }
> = {
  planned: { label: 'В планах', colorClass: 'text-slate-600 dark:text-slate-400' },
  applied: { label: 'Отклик отправлен', colorClass: 'text-blue-700 dark:text-blue-400' },
  test_task: { label: 'Тестовое', colorClass: 'text-violet-700 dark:text-violet-400' },
  tech_interview: { label: 'Тех. собес', colorClass: 'text-amber-700 dark:text-amber-400' },
  offer: { label: 'Оффер', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  rejected: { label: 'Отказ', colorClass: 'text-red-700 dark:text-red-400' },
};

export const BASELINE_MARKET_NEWS: MarketNewsItem[] = [
  {
    id: 'news_deficit_paradox',
    title: 'Парадокс рынка РФ: дефицит 21 000+ кадров при жёстком фильтре джунов',
    category: 'Найм и стажировки',
    topic: 'hiring_salaries',
    dateLabel: '2025–2026',
    summary:
      'По отраслевым оценкам (МИЭТ и профильные ассоциации), нехватка специалистов в российской микроэлектронике превышает 21 000 человек с прогнозом роста до 50 000 к 2030 году. При этом основная нехватка — в Middle/Senior RTL, DV (UVM) и Physical Design, тогда как открытых вакансий Junior RTL «с улицы» в Москве и СПб единицы.',
    honestTakeaway:
      'Не верьте заголовкам про «оторвут с руками»: ошибка в кремнии стоит миллионы долларов, поэтому джунов берут преимущественно через стажировки, школы синтеза и сильные пет-проекты.',
    sourceLabel: 'МИЭТ / обзоры отрасли РФ',
  },
  {
    id: 'news_yadro_syntacore_riscv',
    title: 'YADRO (51% Syntacore) развивает линейку RISC-V ядер и телеком-чипы',
    category: 'YADRO / Syntacore',
    topic: 'yadro_riscv',
    dateLabel: '2025–2026',
    summary:
      'YADRO и Syntacore активно развивают семейства RISC-V ядер SCR1/SCR3/SCR4 (MCU) и многоядерные Linux-кластеры SCR5/SCR7/SCR9, а также инструментарий Syntacore Development Toolkit (Packed-SIMD, крипто- и векторные расширения, OpenSBI/Zephyr). Параллельно идёт длинный цикл создания собственных чипов для базовых станций (горизонт 2028–2031).',
    honestTakeaway:
      'Для входа в команды CPU/SoC важно понимать не только Verilog-синтаксис, но и конвейер, кэш/шины AMBA, bare-metal C и симуляцию/отладку (QEMU, Verilator, waveforms).',
    sourceLabel: 'Syntacore / YADRO / Альянс RISC-V',
  },
  {
    id: 'news_yadro_impulse_school',
    title: 'Главный рабочий вход без опыта: «Школа синтеза» + «YADRO Импульс»',
    category: 'Найм и стажировки',
    topic: 'hiring_salaries',
    dateLabel: 'Весна 2026',
    summary:
      'YADRO делает ставку на ранний отбор через бесплатную двухсеместровую «Школу синтеза цифровых схем» (практика на FPGA в МИЭТ, ИТМО, СПбПУ и др.) и оплачиваемую стажировку «YADRO Импульс» (весенний набор обычно апрель–май, 2–2.5 месяца по 40 ч/нед). Конверсия успешных стажёров «Импульса» в штат традиционно держится на уровне ~80%+.',
    honestTakeaway:
      'Подача на стажировку и участие в Школе синтеза дают в 3–5 раз более высокие шансы на первый оффер, чем холодные отклики на HH без коммерческого стажа.',
    sourceLabel: 'YADRO Careers / Школа синтеза',
  },
  {
    id: 'news_riscv_serial_shift',
    title: 'Массовый выпуск российских RISC-V микроконтроллеров сместился на 2026 год',
    category: 'Рынок РФ и RISC-V',
    topic: 'yadro_riscv',
    dateLabel: '2025–2026',
    summary:
      'Серийное производство отечественных RISC-V микроконтроллеров (Микрон, НИИЭТ, Байкал Электроникс) постепенно выходит в партии в 2026 году, однако крупные прикладные и серверные чипы сталкиваются с длинными сроками разработки и ограничениями фабрик.',
    honestTakeaway:
      'Рынок RTL в России нишевый и цикличный: планируйте 3–6 месяцев на активный поиск первого места и не замыкайтесь на одной компании.',
    sourceLabel: 'CNews / Коммерсантъ / отраслевая пресса',
  },
  {
    id: 'news_dv_uvm_shortage',
    title: 'Верификация (SV + UVM) — самый голодный сегмент найма в дизайн-центрах',
    category: 'Найм и стажировки',
    topic: 'hiring_salaries',
    dateLabel: '2025–2026',
    summary:
      'В реальных SoC-командах на 1 RTL-дизайнера требуется 1.5–2 инженера функциональной верификации (DV). Вакансий Junior/Middle DV с базовым SystemVerilog, SVA и UVM стабильно больше, чем чистого Junior RTL.',
    honestTakeaway:
      'Ваш текущий план даёт отличные SVA и формальную верификацию, но не покрывает UVM. Если захотите ускорить вход в YADRO/Syntacore, добавьте 3–4 недели базового UVM.',
    sourceLabel: 'Вакансии hh.ru / Хабр Карьера',
  },
  {
    id: 'news_eda_vulkan_openlane',
    title: 'Открытые и отечественные EDA (Vulkan EDA, OpenLane 2) vs продовый стек',
    category: 'Инструменты EDA',
    topic: 'eda_tools',
    dateLabel: '2025–2026',
    summary:
      'В РФ разрабатываются отечественные САПР для микроэлектроники (в т.ч. Vulkan EDA), а для обучения активно применяются Verilator, Yosys и OpenLane 2 (Sky130). Однако промышленные маршруты дизайн-центров по-прежнему требуют уверенного владения STA/SDC ограничениями, Linux CLI, Git и скриптами Python/Tcl.',
    honestTakeaway:
      'OpenLane 2 в портфолио — сильный плюс, но без понимания базовых SDC (`create_clock`, `set_input_delay`, `set_false_path`) и Python/Tcl на собесе Junior+ быстро поймают пробел.',
    sourceLabel: 'Открытые релизы EDA / OpenLane',
  },
  {
    id: 'news_fpga_pragmatic_entry',
    title: 'FPGA-разработка остаётся самым надёжным «трамплином» в ASIC RTL',
    category: 'Найм и стажировки',
    topic: 'eda_tools',
    dateLabel: '2025–2026',
    summary:
      'Порог входа в коммерческую FPGA-разработку (Xilinx/AMD Vivado, Intel Quartus, AXI4-Stream, DMA, DSP/телеком) заметно ниже, чем в ASIC, потому что стоимость ошибки на плате несопоставима с ценой фотошаблонов.',
    honestTakeaway:
      'Если после 27 недель не случится мгновенного оффера в ASIC RTL, год коммерческого FPGA даёт ровно тот продовый опыт (тайминги, шины, железо), после которого берут в YADRO на Junior+/Middle.',
    sourceLabel: 'Инженерные сообщества / hh.ru',
  },
];

export const RUSSIAN_RTL_EMPLOYERS: EmployerDossier[] = [
  {
    id: 'yadro',
    name: 'YADRO (Микропроцессоры / Телеком)',
    cities: 'Москва, СПб, Нижний Новгород',
    focus: 'RISC-V SoC, серверные и телеком-подсистемы, RTL, DV/UVM, FPGA-прототипирование',
    entryDoor: 'Школа синтеза цифровых схем → стажировка «YADRO Импульс» (80%+ в штат)',
    seasonWindow: 'Набор «Импульс»: апрель–май (лето) и осень',
    salaryNet: 'Стажёр 75–95к · Jun 115–160к · Mid 220–320к ₽',
    honestBar: 'Жёсткий лайвкодинг на FSM/FIFO/CDC, тайминги, AMBA и чистый SystemVerilog; высокий конкурс на прямого Junior.',
  },
  {
    id: 'syntacore',
    name: 'Syntacore (51% YADRO)',
    cities: 'Санкт-Петербург, Москва',
    focus: 'Процессорные IP-ядра RISC-V (SCR1–SCR9), кэши, векторные блоки, SDK',
    entryDoor: 'Стажировки (CPU RTL / DV) и прямой отбор сильных выпускников с RISC-V проектом',
    seasonWindow: 'Круглогодично точечно + весна/осень',
    salaryNet: 'Стажёр 70–90к · Jun 110–155к · Mid 210–310к ₽',
    honestBar: 'Глубокая микроархитектура: hazard/forwarding, кэши, когерентность, симуляция и Linux/C. Сильнейший фокус на Ветку А (CPU).',
  },
  {
    id: 'synthesis_school',
    name: 'Школа синтеза цифровых схем',
    cities: 'Москва (МИЭТ), СПб (ИТМО/СПбПУ), онлайн',
    focus: 'Практика SystemVerilog + синтез на реальных FPGA-платах, конвейеры, графика/аудио',
    entryDoor: 'Бесплатный открытый набор (2 семестра), сильный нетворк с инженерами YADRO/Syntacore',
    seasonWindow: 'Набор обычно в августе–сентябре',
    salaryNet: 'Обучение (0 ₽) → прямой лифт на стажировку',
    honestBar: 'Требует стабильной еженедельной сдачи лаб на железе; отлично закрывает пробел отсутствия реальных FPGA-плат.',
  },
  {
    id: 'elvees',
    name: 'АО «ПК Элвис»',
    cities: 'Зеленоград (Москва)',
    focus: 'Гетерогенные SoC (Скиф, Мультикор), DSP, периферия AMBA, ASIC/FPGA',
    entryDoor: 'Прямые вакансии Junior RTL / DV / FPGA и взаимодействие с МИЭТ',
    seasonWindow: 'Круглогодично',
    salaryNet: 'Jun 95–140к · Mid 180–260к ₽',
    honestBar: 'Классический дизайн-центр: сильные требования к пониманию схемотехники, шин AXI/APB и документации.',
  },
  {
    id: 'baikal',
    name: 'Байкал Электроникс',
    cities: 'Москва, Зеленоград',
    focus: 'Процессоры и микроконтроллеры (в т.ч. RISC-V направления), верификация и прототипирование',
    entryDoor: 'Точечный найм Junior+/Middle RTL, DV и FPGA-инженеров',
    seasonWindow: 'Точечно под проекты',
    salaryNet: 'Jun 110–150к · Mid 210–300к ₽',
    honestBar: 'Команда компактная, джунов без опыта берут редко — нужен готовый портфельный проект и уверенный SV.',
  },
  {
    id: 'mikron_niiet',
    name: 'Микрон / НИИЭТ и FPGA-компании',
    cities: 'Зеленоград, Воронеж, Москва, СПб',
    focus: 'Серийные MCU (RISC-V), телеком/радиоэлектроника, ПЛИС (Vivado/Quartus)',
    entryDoor: 'Самый доступный прямой вход на Junior FPGA / Digital Design',
    seasonWindow: 'Круглогодично',
    salaryNet: 'Jun 85–130к · Mid 160–240к ₽',
    honestBar: 'Ниже входной фильтр, чем в YADRO CPU, но даёт реальный коммерческий стаж в трудовой и работу с реальным железом.',
  },
];

export const ENTRY_PATH_REALITY: EntryPathReality[] = [
  {
    id: 'asic_rtl',
    role: 'ASIC / CPU RTL-инженер',
    entryDifficulty: 'Высокая (узкая воронка)',
    demandLevel: 'Высокий на Mid+, низкий на Jun «с улицы»',
    juniorSalaryNet: '110–160к ₽ (стажёр 70–95к)',
    roadmapFitPercent: 84,
    whatRoadmapCovers: 'SystemVerilog, FSM, конвейер RV32I, Async FIFO/CDC, AMBA APB/AXI, SVA, Formal, Bugs, OpenLane 2.',
    whatIsMissing: 'Практика SDC/STA на коммерческом уровне, Tcl/Python-автоматизация, реальный командный tape-out.',
    honestAdvice: 'Цель №1 через «YADRO Импульс» / «Школу синтеза» + добавленные модули SDC/STA и Python/Tcl.',
  },
  {
    id: 'fpga',
    role: 'FPGA-разработчик (ПЛИС)',
    entryDifficulty: 'Средняя (реалистичный вход)',
    demandLevel: 'Стабильно высокий по всей РФ',
    juniorSalaryNet: '95–145к ₽',
    roadmapFitPercent: 72,
    whatRoadmapCovers: 'Весь синтезируемый RTL, тайминги, CDC, AXI4-Lite/Stream, отладка, Embedded C.',
    whatIsMissing: 'Практика в Vivado / Quartus, отладка на реальной плате (ILA / ChipScope), XDC-ограничения и DDR/Ethernet IP.',
    honestAdvice: 'Лучший «план Б» (или первый коммерческий год): купите недорогую плату (Tang Nano / Artix-7) и прошейте свой проект.',
  },
  {
    id: 'dv_uvm',
    role: 'DV / Верификатор (SV + UVM)',
    entryDifficulty: 'Средняя (наибольший дефицит)',
    demandLevel: 'Максимальный в YADRO / Syntacore',
    juniorSalaryNet: '115–165к ₽',
    roadmapFitPercent: 60,
    whatRoadmapCovers: 'SystemVerilog, SVA-ассерты, функциональное покрытие (Coverage), Formal, поиск багов (H1–H10).',
    whatIsMissing: 'ООП в SystemVerilog, методология UVM (driver/monitor/scoreboard/sequences/RAL), constrained random.',
    honestAdvice: 'Если через 4–5 месяцев отклики на чистый RTL идут туго, добор базового UVM резко увеличивает число интервью.',
  },
];

const LOCAL_CAREER_TRACKING_KEY = 'yadro_rtl_career_tracking_v1';

const DEFAULT_TRACKING_STORE: CareerTrackingStore = {
  applications: [],
  mockInterviews: [],
  portfolioChecks: {},
};

export function readCareerTrackingStore(): CareerTrackingStore {
  try {
    const raw = localStorage.getItem(LOCAL_CAREER_TRACKING_KEY);
    if (!raw) return { ...DEFAULT_TRACKING_STORE };
    const parsed = JSON.parse(raw) as Partial<CareerTrackingStore>;
    return {
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      mockInterviews: Array.isArray(parsed.mockInterviews) ? parsed.mockInterviews : [],
      portfolioChecks:
        parsed.portfolioChecks && typeof parsed.portfolioChecks === 'object'
          ? parsed.portfolioChecks
          : {},
    };
  } catch {
    return { ...DEFAULT_TRACKING_STORE };
  }
}

export function saveCareerTrackingStore(store: CareerTrackingStore): void {
  try {
    localStorage.setItem(LOCAL_CAREER_TRACKING_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function parseIsoUtc(iso: string): number | null {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatUtcToIso(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeHonestReadinessAudit(
  visibleTasks: MergedRoadmapTask[],
  allTasks: MergedRoadmapTask[],
  levelProfile: EngineeringLevelProfile,
  boostStatuses: BoostPackStatus[],
  tracking: CareerTrackingStore,
  todayIso: string
): HonestReadinessAudit {
  const totalTasks = visibleTasks.length;
  const doneTasks = visibleTasks.filter((t) => t.done);
  const completedTasks = doneTasks.length;

  const verified4of4Count = doneTasks.filter((t) => t.checklistDoneCount === 4).length;
  const checkboxOnlyCount = completedTasks - verified4of4Count;
  const verificationIntegrityPercent =
    completedTasks > 0 ? Math.round((verified4of4Count / completedTasks) * 100) : 0;

  const notesOnDone = doneTasks.filter((t) => t.hasPersonalNote).length;
  const notesCoveragePercent =
    completedTasks > 0 ? Math.round((notesOnDone / completedTasks) * 100) : 0;

  const hardExpertTasks = visibleTasks.filter(
    (t) => t.difficulty === 'Hard' || t.difficulty === 'Expert'
  );
  const hardExpertTotal = hardExpertTasks.length;
  const hardExpertDone = hardExpertTasks.filter((t) => t.done).length;
  const hardExpertVerified = hardExpertTasks.filter(
    (t) => t.done && t.checklistDoneCount === 4
  ).length;

  const inflatedSelfAxes = levelProfile.competencies
    .filter((c) => c.selfLevel - c.autoLevel >= 1.2)
    .map((c) => ({
      id: c.id,
      shortLabel: c.shortLabel,
      selfLevel: c.selfLevel,
      autoLevel: c.autoLevel,
    }));

  // Compute active days in last 14 days and consecutive streak from completed task effective dates <= today
  const todayMs = parseIsoUtc(todayIso) ?? Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const completedDateSet = new Set<string>();
  for (const t of doneTasks) {
    if (t.effectiveIsoDate) {
      completedDateSet.add(t.effectiveIsoDate);
    }
  }

  let activeDaysLast14 = 0;
  for (let offset = 0; offset < 14; offset += 1) {
    const iso = formatUtcToIso(todayMs - offset * dayMs);
    if (completedDateSet.has(iso)) activeDaysLast14 += 1;
  }

  // Consecutive streak ending today or yesterday
  let currentStreakDays = 0;
  const startOffset = completedDateSet.has(todayIso) ? 0 : 1;
  for (let offset = startOffset; offset < 180; offset += 1) {
    const iso = formatUtcToIso(todayMs - offset * dayMs);
    if (completedDateSet.has(iso)) {
      currentStreakDays += 1;
    } else {
      break;
    }
  }

  // Actual weekly pace over active timeline (from earliest completed date to today, minimum 1 week)
  const completedDatesSorted = Array.from(completedDateSet).sort();
  let actualTasksPerWeek = 0;
  if (completedTasks > 0 && completedDatesSorted.length > 0) {
    const firstMs = parseIsoUtc(completedDatesSorted[0]) ?? todayMs;
    const elapsedDays = Math.max(7, Math.round((todayMs - firstMs) / dayMs) + 1);
    actualTasksPerWeek = Math.round((completedTasks / (elapsedDays / 7)) * 10) / 10;
  }

  const endMs = parseIsoUtc(ROADMAP_END_ISO) ?? todayMs + 180 * dayMs;
  const remainingTasks = Math.max(0, totalTasks - completedTasks);
  const weeksLeftToDeadline = Math.max(1, (endMs - todayMs) / (7 * dayMs));
  const requiredTasksPerWeek = Math.round((remainingTasks / weeksLeftToDeadline) * 10) / 10;

  let honestFinishIso: string | null = null;
  let honestFinishNote = 'Отметьте минимум 5 задач с приёмкой, чтобы рассчитать честный прогноз финиша.';
  if (remainingTasks === 0 && totalTasks > 0) {
    honestFinishIso = todayIso;
    honestFinishNote = 'Все задачи выбранного трека закрыты.';
  } else if (completedTasks >= 5 && actualTasksPerWeek > 0.4) {
    const weeksNeeded = remainingTasks / actualTasksPerWeek;
    const projectedMs = todayMs + Math.round(weeksNeeded * 7) * dayMs;
    honestFinishIso = formatUtcToIso(projectedMs);
    if (projectedMs > endMs + 7 * dayMs) {
      honestFinishNote = `При фактическом темпе (${actualTasksPerWeek} зад/нед) финиш уходит за дедлайн 31 мая — нужно ${requiredTasksPerWeek} зад/нед.`;
    } else {
      honestFinishNote = `Фактический темп (${actualTasksPerWeek} зад/нед) укладывается в дедлайн 31 мая.`;
    }
  }

  // Portfolio, Mocks & Applications
  const portfolioTotalCount = PORTFOLIO_CHECKLIST_ITEMS.length;
  const portfolioDoneCount = PORTFOLIO_CHECKLIST_ITEMS.filter(
    (item) => Boolean(tracking.portfolioChecks[item.id])
  ).length;
  const portfolioRatio = portfolioTotalCount > 0 ? portfolioDoneCount / portfolioTotalCount : 0;

  const mockCount = tracking.mockInterviews.length;
  const mockCleanCount = tracking.mockInterviews.filter((m) => m.outcome === 'clean').length;
  const mockHintsCount = tracking.mockInterviews.filter((m) => m.outcome === 'hints').length;
  const mockCleanRatePercent =
    mockCount > 0 ? Math.round(((mockCleanCount + mockHintsCount * 0.5) / mockCount) * 100) : null;

  const applicationsTotal = tracking.applications.length;
  const interviewsCount = tracking.applications.filter(
    (a) => a.stage === 'tech_interview' || a.stage === 'offer'
  ).length;
  const offersCount = tracking.applications.filter((a) => a.stage === 'offer').length;

  // Compute honest practice-weighted standing (do not let unverified self-ratings inflate hiring odds!)
  const practiceOnlyScores = levelProfile.competencies.reduce((acc, c) => {
    // Allow at most +0.6 credit from self-rating above verified practice for hiring odds
    const honestAxis = Math.min(c.effectiveLevel, c.autoLevel + 0.6);
    acc[c.id] = Math.round(honestAxis * 10) / 10;
    return acc;
  }, {} as SkillRatingsMap);

  const honestStanding = evaluateCareerStanding(practiceOnlyScores, 0);
  const practiceAvg = levelProfile.autoOverallLevel;
  const hardRatio = hardExpertTotal > 0 ? hardExpertDone / hardExpertTotal : 0;
  const integrityFactor = completedTasks >= 5 ? 0.65 + 0.35 * (verificationIntegrityPercent / 100) : 0.7;

  const sdcPack = boostStatuses.find((b) => b.pack.id === 'sdc_sta');
  const pyTclPack = boostStatuses.find((b) => b.pack.id === 'python_tcl');
  const sdcDoneRatio = sdcPack && sdcPack.totalCount > 0 ? sdcPack.completedCount / sdcPack.totalCount : 0;
  const pyTclDoneRatio =
    pyTclPack && pyTclPack.totalCount > 0 ? pyTclPack.completedCount / pyTclPack.totalCount : 0;

  // Honest Interview Survival Odds (conservative, grounded in real hiring filters)
  const internProb = Math.min(
    88,
    Math.max(
      5,
      Math.round(
        (Math.min(1, honestStanding.effectiveScore / 2.2) * 58 +
          portfolioRatio * 20 +
          Math.min(1, mockCount / 3) * 10) *
          integrityFactor
      )
    )
  );

  const fpgaProb = Math.min(
    82,
    Math.max(
      4,
      Math.round(
        (Math.min(1, honestStanding.effectiveScore / 2.7) * 52 +
          hardRatio * 15 +
          portfolioRatio * 18 +
          Math.min(1, mockCount / 4) * 8) *
          integrityFactor
      )
    )
  );

  const rtlJuniorProb = Math.min(
    78,
    Math.max(
      3,
      Math.round(
        (Math.min(1, honestStanding.effectiveScore / 3.1) * 46 +
          hardRatio * 16 +
          portfolioRatio * 18 +
          (sdcDoneRatio * 6 + pyTclDoneRatio * 6) +
          Math.min(1, mockCount / 5) * 8) *
          integrityFactor
      )
    )
  );

  // Middle RTL is strictly capped because self-study cannot substitute commercial tape-out/SoC production
  const rtlMiddleProb = Math.min(
    18,
    Math.max(
      1,
      Math.round(
        (Math.min(1, practiceAvg / 3.4) * 10 +
          (sdcDoneRatio + pyTclDoneRatio) * 3 +
          portfolioRatio * 4) *
          integrityFactor
      )
    )
  );

  const hiringOdds: HonestHiringOddsItem[] = [
    {
      id: 'intern',
      label: 'Стажировка YADRO Импульс / Школа синтеза',
      salaryRange: '70–95к ₽ net',
      probabilityPercent: internProb,
      verdict:
        internProb >= 65
          ? 'Реалистичная цель на ближайший набор'
          : internProb >= 35
            ? 'Нужно добрать практику FSM/FIFO и 1–2 мок-собеса'
            : 'Пока рано: закройте этапы 1–2 с приёмкой 4/4',
      keyBlocker:
        practiceAvg < 1.8
          ? `Мало подтверждённой практики (${practiceAvg.toFixed(1)}/5)`
          : portfolioDoneCount < 3
            ? `Слабое портфолио GitHub (${portfolioDoneCount}/${portfolioTotalCount})`
            : 'Подайтесь в окно набора (весна/осень) и прогоните 3 лайвкодинга',
    },
    {
      id: 'fpga_junior',
      label: 'Junior FPGA-разработчик (ПЛИС)',
      salaryRange: '95–145к ₽ net',
      probabilityPercent: fpgaProb,
      verdict:
        fpgaProb >= 60
          ? 'Рабочий прямой вход в коммерческий опыт'
          : fpgaProb >= 30
            ? 'Средние шансы: не хватает практики синтеза и отладки'
            : 'Низкие шансы на текущем этапе',
      keyBlocker:
        hardExpertDone < 15
          ? `Мало сложных задач Hard/Expert (${hardExpertDone}/${hardExpertTotal})`
          : 'Для FPGA желательно прогнать проект в Vivado/Quartus или на недорогой плате',
    },
    {
      id: 'rtl_junior',
      label: 'Junior RTL (YADRO / Syntacore, прямой найм)',
      salaryRange: '110–160к ₽ net',
      probabilityPercent: rtlJuniorProb,
      verdict:
        rtlJuniorProb >= 60
          ? 'Конкурентный профиль для прямого тех. интервью'
          : rtlJuniorProb >= 30
            ? 'Есть риск срезаться на CDC, STA/SDC или защите проекта'
            : 'Прямой отклик сейчас почти наверняка даст автоотказ',
      keyBlocker:
        sdcDoneRatio < 0.5 || pyTclDoneRatio < 0.5
          ? 'Не закрыты рыночные пробелы SDC/STA и Python/Tcl'
          : portfolioDoneCount < 5
            ? `Портфолио не доведено до найма (${portfolioDoneCount}/${portfolioTotalCount})`
            : mockCount < 3
              ? 'Нет практики устной защиты и лайвкодинга на время'
              : 'Узкая воронка прямых вакансий — комбинируйте с Импульсом',
    },
    {
      id: 'rtl_middle',
      label: 'Middle RTL (без коммерческого стажа)',
      salaryRange: '210–320к ₽ net',
      probabilityPercent: rtlMiddleProb,
      verdict: 'Потолок самостоятельной подготовки',
      keyBlocker:
        'Для Middle нужен 1.5–3 года коммерческого SoC/FPGA/DV и реальное закрытие STA — курс этого не заменяет.',
    },
  ];

  // Dynamic brutally honest diagnostic flags
  const flags: HonestAuditFlag[] = [];

  if (completedTasks >= 5 && verificationIntegrityPercent < 55) {
    flags.push({
      id: 'flag_checkbox_illusion',
      severity: 'critical',
      title: `Иллюзия прогресса: только ${verificationIntegrityPercent}% закрытых задач прошли приёмку 4/4`,
      detail: `${checkboxOnlyCount} из ${completedTasks} задач отмечены просто галочкой без полного цикла (код → Verilator -Wall → Yosys → волны/заметки). На тех. собеседовании такие темы «сыпятся» первыми.`,
      actionHint: 'Открывайте карточку задачи и закрывайте все 4 пункта приёмки перед галочкой «Готово».',
    });
  } else if (completedTasks >= 5) {
    flags.push({
      id: 'flag_verification_good',
      severity: 'ok',
      title: `Честная дисциплина приёмки: ${verificationIntegrityPercent}% задач проверены 4/4`,
      detail: `${verified4of4Count} из ${completedTasks} задач прошли полную инженерную проверку — это снижает риск провала на лайвкодинге.`,
    });
  } else {
    flags.push({
      id: 'flag_early_stage',
      severity: 'warning',
      title: 'Недостаточно подтверждённой практики для оценки темпа',
      detail: `Сейчас закрыто ${completedTasks} задач из ${totalTasks}. Чтобы система честно считала скорость и шансы на оффер, закройте первую неделю с приёмкой 4/4.`,
    });
  }

  if (inflatedSelfAxes.length > 0) {
    const listText = inflatedSelfAxes
      .slice(0, 3)
      .map((a) => `${a.shortLabel} (самооценка ${a.selfLevel} vs практика ${a.autoLevel.toFixed(1)})`)
      .join(', ');
    flags.push({
      id: 'flag_inflated_self',
      severity: 'warning',
      title: `Риск завышенной самооценки по ${inflatedSelfAxes.length} осям`,
      detail: `Самооценка существенно опережает закрытые задачи: ${listText}. Рынок оценивает не «знаю теорию», а умение написать без ошибок на доске.`,
      actionHint: 'Пройдите задачи Hard/Expert в этих разделах или запишите мок-собес с чистого листа.',
    });
  }

  const missingBoosts = boostStatuses.filter((b) => !b.isFullyAdded);
  if (missingBoosts.length > 0) {
    flags.push({
      id: 'flag_missing_boosts',
      severity: 'warning',
      title: `В плане не хватает рыночных модулей: ${missingBoosts.map((b) => b.pack.shortLabel).join(' и ')}`,
      detail:
        'Исходный CSV почти не трогает практические SDC-файлы и автоматизацию на Python/Tcl — именно на этих вопросах часто отсеивают кандидатов на Junior+.',
      actionHint: 'Добавьте модули усиления в один клик прямо из этого раздела или на карте грейдов.',
    });
  }

  if (mockCount === 0) {
    flags.push({
      id: 'flag_no_mocks',
      severity: 'warning',
      title: '0 записанных мок-собеседований и лайвкодингов на время',
      detail:
        'Решение задач в спокойном темпе с документацией сильно отличается от 45-минутного собеса в YADRO, где нужно писать Async FIFO или FSM с чистого листа и вслух объяснять каждый триггер.',
      actionHint: 'Заводите хотя бы 1 таймерный мок раз в 2 недели в трекере ниже.',
    });
  }

  if (portfolioDoneCount < 4) {
    flags.push({
      id: 'flag_portfolio_thin',
      severity: 'warning',
      title: `Портфолио GitHub ещё не готово к отправке (${portfolioDoneCount}/${portfolioTotalCount})`,
      detail:
        'Без коммерческого опыта в резюме единственный способ убедить нанимающего менеджера — чистый GitHub-проект с Verilator -Wall, Yosys-отчётом, волнами и CI.',
    });
  }

  if (allTasks.length > 0 && completedTasks >= 10 && notesCoveragePercent < 30) {
    flags.push({
      id: 'flag_low_notes',
      severity: 'warning',
      title: `Редкие инженерные заметки (${notesCoveragePercent}% закрытых задач)`,
      detail:
        'Без фиксации граблей, причин багов и формул тайминга через 2 месяца половина материала забудется к финальному этапу собеседований.',
    });
  }

  // Overall Honest Discipline Score (0..100)
  const overallHonestScore = Math.min(
    100,
    Math.round(
      (completedTasks > 0 ? verificationIntegrityPercent * 0.35 : 0) +
        portfolioRatio * 25 +
        Math.min(1, mockCount / 4) * 15 +
        Math.min(1, activeDaysLast14 / 10) * 15 +
        Math.min(1, hardRatio * 2) * 10
    )
  );

  return {
    completedTasks,
    totalTasks,
    verified4of4Count,
    checkboxOnlyCount,
    verificationIntegrityPercent,
    notesCoveragePercent,
    hardExpertTotal,
    hardExpertDone,
    hardExpertVerified,
    inflatedSelfAxes,
    activeDaysLast14,
    currentStreakDays,
    actualTasksPerWeek,
    requiredTasksPerWeek,
    honestFinishIso,
    honestFinishNote,
    portfolioDoneCount,
    portfolioTotalCount,
    mockCount,
    mockCleanRatePercent,
    applicationsTotal,
    interviewsCount,
    offersCount,
    overallHonestScore,
    hiringOdds,
    flags,
  };
}
