export type TrackBranch =
  | 'Общая база'
  | 'Ветка А: CPU (RISC-V)'
  | 'Ветка Б: ASIC (GDSII)'
  | 'Резерв';

export type TrackPreference = 'all' | 'cpu' | 'asic';

export type Difficulty = 'Easy' | 'Medium' | 'Hard' | 'Expert' | 'Практика';

export type ActiveView = 'overview' | 'weeks' | 'tasks' | 'review' | 'skills' | 'market';

export interface AcceptanceChecklist {
  step1: boolean;
  step2: boolean;
  step3: boolean;
  step4: boolean;
}

export const DEFAULT_CHECKLIST: AcceptanceChecklist = {
  step1: false,
  step2: false,
  step3: false,
  step4: false,
};

export interface BaseRoadmapTask {
  id: string;
  rowIndex: number;
  title: string;
  code: string | null;
  cleanTitle: string;
  branch: TrackBranch;
  minutes: number;
  dateRaw: string;
  isoDate: string | null;
  dayOfWeek: string;
  roadmapNote: string;
  materialUrl: string;
  defaultReview: boolean;
  week: string;
  weekNumber: number | null;
  section: string;
  defaultDone: boolean;
  difficulty: Difficulty;
  stage: string;
  stageOrder: number;
}

export interface TaskOverride {
  done: boolean;
  review: boolean;
  personalNote: string;
  checklist?: AcceptanceChecklist;
  customDueDate?: string;
  updatedAtMs?: number;
}

export interface CustomTaskRecord {
  id: string;
  title: string;
  branch: TrackBranch;
  minutes: number;
  isoDate: string;
  stage: string;
  section: string;
  difficulty: Difficulty;
  roadmapNote: string;
  materialUrl: string;
  done: boolean;
  review: boolean;
  personalNote: string;
  checklist: AcceptanceChecklist;
  updatedAtMs?: number;
}

export interface CustomTaskFormValues {
  title: string;
  branch: TrackBranch;
  minutes: number;
  isoDate: string;
  stage: string;
  section: string;
  difficulty: Difficulty;
  roadmapNote: string;
  materialUrl: string;
}

export interface MergedRoadmapTask extends BaseRoadmapTask {
  done: boolean;
  review: boolean;
  personalNote: string;
  hasPersonalNote: boolean;
  checklist: AcceptanceChecklist;
  checklistDoneCount: number;
  customDueDate: string;
  effectiveIsoDate: string | null;
  effectiveDayOfWeek: string;
  effectiveWeek: string;
  effectiveWeekNumber: number | null;
  isRescheduled: boolean;
  isCustom: boolean;
}

export interface UserPreferences {
  selectedTrack: TrackPreference;
  includeReserve: boolean;
  dailyTargetMinutes: number;
}

export const ROADMAP_CSV_PATH =
  '/assets/aistudio/YADRO_RTL_Roadmap_Notion_csv_4298c06f37da8057b9b9d5b4fc1a8c77_all_aa9f3b15.csv';

export const ROADMAP_START_ISO = '2026-12-01';
export const ROADMAP_END_ISO = '2027-05-31';

export const MAX_PERSONAL_NOTE_LENGTH = 4000;
export const MAX_CUSTOM_TITLE_LENGTH = 200;
export const MAX_CUSTOM_NOTE_LENGTH = 1000;
export const MAX_CUSTOM_URL_LENGTH = 500;
export const MIN_TASK_MINUTES = 5;
export const MAX_TASK_MINUTES = 480;
export const MIN_DAILY_TARGET_MINUTES = 15;
export const MAX_DAILY_TARGET_MINUTES = 480;

export const ROADMAP_STAGES: string[] = [
  '1. База RTL & Тайминги',
  '2. FSM, Конвейеры & CDC',
  '3. Шины AMBA, SVA & Баги',
  '4. Специализация + Си',
  '5. Проект (GitHub)',
  '6. Дожим под YADRO',
  'Резерв (по желанию)',
];

export const ROADMAP_SECTIONS: string[] = [
  'G1-G8',
  'R1-R11',
  'HDLBits Мостик',
  'Закрепление',
  'AMBA (P1-P4)',
  'SVA (A1-A7)',
  'TB & Coverage',
  'Formal (F1-F7)',
  'Bugs (H1-H10)',
  'CPU (S2/S3/S9)',
  'ASIC (S5/S7/S8/W)',
  'Embedded C (V0)',
  'Проект',
  'Собес & Си',
];

export const ROADMAP_BRANCHES: TrackBranch[] = [
  'Общая база',
  'Ветка А: CPU (RISC-V)',
  'Ветка Б: ASIC (GDSII)',
  'Резерв',
];

export function countChecklistDone(cl: AcceptanceChecklist): number {
  return (cl.step1 ? 1 : 0) + (cl.step2 ? 1 : 0) + (cl.step3 ? 1 : 0) + (cl.step4 ? 1 : 0);
}

export function normalizeChecklist(cl?: Partial<AcceptanceChecklist> | null): AcceptanceChecklist {
  return {
    step1: Boolean(cl?.step1),
    step2: Boolean(cl?.step2),
    step3: Boolean(cl?.step3),
    step4: Boolean(cl?.step4),
  };
}

export function getChecklistLabels(task: Pick<BaseRoadmapTask, 'section' | 'difficulty'>): [
  string,
  string,
  string,
  string,
] {
  const sec = task.section;
  if (
    sec === 'SVA (A1-A7)' ||
    sec === 'TB & Coverage' ||
    sec === 'Formal (F1-F7)' ||
    sec === 'Bugs (H1-H10)'
  ) {
    return [
      'Свойства / тестбенч и проверки написаны',
      'Граничные кейсы и поведение на reset проверены',
      'Волны в GTKWave или контрпример разобраны',
      'Причина бага / инвариант зафиксированы в заметках',
    ];
  }

  if (sec === 'Закрепление' || sec === 'Собес & Си' || sec === 'Embedded C (V0)') {
    return [
      'Решено с чистого листа без подсказок',
      'Проверены краевые случаи, знаковость и переполнение',
      'Устный разбор и ключевые формулы проговорены вслух',
      'Слабые места и шпаргалка зафиксированы в заметках',
    ];
  }

  return [
    'RTL-код и схема написаны и структурированы',
    'Verilator --lint-only -Wall пройден без предупреждений',
    'Синтез в Yosys проверен (0 защёлок, критический путь)',
    'Юнит-тест пройден, временные диаграммы проверены',
  ];
}

export type CompetencyId =
  | 'digital_timing'
  | 'rtl_fsm_cdc'
  | 'amba_buses'
  | 'verification_sva'
  | 'debug_bugs'
  | 'specialization'
  | 'embedded_c'
  | 'project_interview';

export const COMPETENCY_IDS: CompetencyId[] = [
  'digital_timing',
  'rtl_fsm_cdc',
  'amba_buses',
  'verification_sva',
  'debug_bugs',
  'specialization',
  'embedded_c',
  'project_interview',
];

export type SkillRatingsMap = Record<CompetencyId, number>;

export const DEFAULT_SKILL_RATINGS: SkillRatingsMap = {
  digital_timing: 0,
  rtl_fsm_cdc: 0,
  amba_buses: 0,
  verification_sva: 0,
  debug_bugs: 0,
  specialization: 0,
  embedded_c: 0,
  project_interview: 0,
};

export type LevelSnapshotSource = 'calibration' | 'manual' | 'milestone';

export interface LevelSnapshotRecord {
  id: string;
  recordedDate: string; // YYYY-MM-DD
  overallLevel: number; // 0.0..5.0
  autoLevel: number; // 0.0..5.0
  selfAvg: number; // 0.0..5.0
  completedTasks: number;
  source: LevelSnapshotSource;
  skillScores: SkillRatingsMap;
  updatedAtMs?: number;
}

export interface LevelRubricItem {
  level: number;
  shortLabel: string;
  description: string;
}

export const LEVEL_RUBRIC: LevelRubricItem[] = [
  {
    level: 0,
    shortLabel: '0 · Ноль',
    description: 'Тема ещё не изучалась, практики не было.',
  },
  {
    level: 1,
    shortLabel: '1 · База / Вуз',
    description: 'Понимаю базовые концепции, пишу простые модули с подсказками и примерами.',
  },
  {
    level: 2,
    shortLabel: '2 · Уровень Стажёра',
    description: 'Пишу чистый синтезируемый SV, FSM и простые тестбенчи — уровень отбора на стажировку.',
  },
  {
    level: 3,
    shortLabel: '3 · Уровень Junior RTL',
    description: 'Уверенно закрываю конвейеры, FIFO/CDC, APB/AXI, SVA и прохожу Verilator -Wall / Yosys.',
  },
  {
    level: 4,
    shortLabel: '4 · Уровень Middle RTL',
    description: 'Коммерческий опыт разработки подсистем SoC/CPU, закрытие STA/SDC и EDA-автоматизация.',
  },
  {
    level: 5,
    shortLabel: '5 · Senior / Architect',
    description: 'Опыт коммерческих tape-out, архитектура ядер/SoC и глубокая оптимизация PPA.',
  },
];

export function sanitizeSkillLevel(val: unknown): number {
  const num = Math.round(Number(val));
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(5, num));
}

export function normalizeSkillRatings(
  input?: Partial<Record<string, unknown>> | null
): SkillRatingsMap {
  return {
    digital_timing: sanitizeSkillLevel(input?.digital_timing ?? 0),
    rtl_fsm_cdc: sanitizeSkillLevel(input?.rtl_fsm_cdc ?? 0),
    amba_buses: sanitizeSkillLevel(input?.amba_buses ?? 0),
    verification_sva: sanitizeSkillLevel(input?.verification_sva ?? 0),
    debug_bugs: sanitizeSkillLevel(input?.debug_bugs ?? 0),
    specialization: sanitizeSkillLevel(input?.specialization ?? 0),
    embedded_c: sanitizeSkillLevel(input?.embedded_c ?? 0),
    project_interview: sanitizeSkillLevel(input?.project_interview ?? 0),
  };
}

