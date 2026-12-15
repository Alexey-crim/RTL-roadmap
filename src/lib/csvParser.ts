import {
  BaseRoadmapTask,
  Difficulty,
  MergedRoadmapTask,
  TrackBranch,
} from '../types/roadmap';

const MONTH_MAP: Record<string, string> = {
  January: '01',
  February: '02',
  March: '03',
  April: '04',
  May: '05',
  June: '06',
  July: '07',
  August: '08',
  September: '09',
  October: '10',
  November: '11',
  December: '12',
};

const ISO_TO_EN_MONTH: Record<string, string> = {
  '01': 'January',
  '02': 'February',
  '03': 'March',
  '04': 'April',
  '05': 'May',
  '06': 'June',
  '07': 'July',
  '08': 'August',
  '09': 'September',
  '10': 'October',
  '11': 'November',
  '12': 'December',
};

const RU_MONTH_SHORT: Record<string, string> = {
  '01': 'янв',
  '02': 'фев',
  '03': 'мар',
  '04': 'апр',
  '05': 'мая',
  '06': 'июн',
  '07': 'июл',
  '08': 'авг',
  '09': 'сен',
  '10': 'окт',
  '11': 'ноя',
  '12': 'дек',
};

const RU_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

export function parseEnglishDateToIso(dateStr: string): string | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const match = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(trimmed);
  if (!match) return null;
  const month = MONTH_MAP[match[1]];
  if (!month) return null;
  const day = match[2].padStart(2, '0');
  const year = match[3];
  return `${year}-${month}-${day}`;
}

export function formatIsoToEnglishDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return '';
  const monthEn = ISO_TO_EN_MONTH[parts[1]];
  if (!monthEn) return '';
  const dayNum = parseInt(parts[2], 10);
  return `${monthEn} ${dayNum}, ${parts[0]}`;
}

export function getRuDayOfWeekFromIso(isoDate: string | null): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  return RU_WEEKDAYS[dt.getUTCDay()] ?? '';
}

/**
 * Maps any ISO date to the corresponding roadmap week (Week 01 starts Monday Nov 30, 2026).
 */
export function deriveWeekFromIsoDate(isoDate: string | null): {
  week: string;
  weekNumber: number | null;
} {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { week: 'Резерв', weekNumber: null };
  }
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const targetMs = Date.UTC(y, m - 1, d);
  // Monday of Week 01 is Nov 30, 2026 (Dec 1, 2026 is Tuesday)
  const week1MonMs = Date.UTC(2026, 10, 30);
  const diffDays = Math.floor((targetMs - week1MonMs) / 86_400_000);
  const weekNum = Math.floor(diffDays / 7) + 1;
  if (weekNum < 1) {
    return { week: 'Неделя 01', weekNumber: 1 };
  }
  if (weekNum > 27) {
    return { week: 'Неделя 27', weekNumber: 27 };
  }
  return {
    week: `Неделя ${String(weekNum).padStart(2, '0')}`,
    weekNumber: weekNum,
  };
}

export function addDaysToIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatIsoDateRu(isoDate: string | null): string {
  if (!isoDate) return 'Без даты';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dayNum = parseInt(parts[2], 10);
  const monthRu = RU_MONTH_SHORT[parts[1]] ?? parts[1];
  return `${dayNum} ${monthRu}`;
}

export function formatIsoDateFullRu(isoDate: string | null): string {
  if (!isoDate) return 'Резервный пул';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const dayNum = parseInt(parts[2], 10);
  const monthRu = RU_MONTH_SHORT[parts[1]] ?? parts[1];
  return `${dayNum} ${monthRu} ${parts[0]}`;
}

export function formatDuration(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0 мин';
  if (totalMinutes < 60) return `${totalMinutes} мин`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) return `${hours} ч`;
  return `${hours} ч ${mins} мин`;
}

export function formatHoursDecimal(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  return `${hours.toFixed(1)} ч`;
}

export function extractCodeAndTitle(rawTitle: string): { code: string | null; cleanTitle: string } {
  const trimmed = rawTitle.trim();
  const bracketMatch = /^\[([^\]]+)\]\s*(.+)$/.exec(trimmed);
  if (bracketMatch) {
    return {
      code: bracketMatch[1].trim(),
      cleanTitle: bracketMatch[2].trim(),
    };
  }
  return { code: null, cleanTitle: trimmed };
}

export function parseWeekNumber(weekStr: string): number | null {
  const match = /Неделя\s+(\d+)/i.exec(weekStr.trim());
  if (!match) return null;
  return parseInt(match[1], 10);
}

export function parseStageOrder(stageStr: string): number {
  const match = /^(\d+)\./.exec(stageStr.trim());
  if (match) return parseInt(match[1], 10);
  return 99;
}

function normalizeBranch(raw: string): TrackBranch {
  const val = raw.trim();
  if (val === 'Ветка А: CPU (RISC-V)') return 'Ветка А: CPU (RISC-V)';
  if (val === 'Ветка Б: ASIC (GDSII)') return 'Ветка Б: ASIC (GDSII)';
  if (val === 'Резерв') return 'Резерв';
  return 'Общая база';
}

function normalizeDifficulty(raw: string): Difficulty {
  const val = raw.trim();
  if (
    val === 'Easy' ||
    val === 'Medium' ||
    val === 'Hard' ||
    val === 'Expert' ||
    val === 'Практика'
  ) {
    return val;
  }
  return 'Medium';
}

export function parseRoadmapCsv(rawText: string): BaseRoadmapTask[] {
  const rows = parseCsvRows(rawText);
  if (rows.length < 2) return [];

  const header = rows[0].map((col) => col.trim());
  const colIdx = (name: string) => header.indexOf(name);

  const iTask = colIdx('Задача');
  const iBranch = colIdx('Ветка');
  const iMinutes = colIdx('Время (мин)');
  const iDate = colIdx('Дата');
  const iDay = colIdx('День');
  const iNotes = colIdx('Заметки');
  const iMaterial = colIdx('Материал');
  const iReview = colIdx('На повтор');
  const iWeek = colIdx('Неделя');
  const iSection = colIdx('Раздел');
  const iDone = colIdx('Сделано');
  const iDiff = colIdx('Сложность');
  const iStage = colIdx('Этап');

  const tasks: BaseRoadmapTask[] = [];
  let seq = 0;

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    if (!cols || cols.length < 5) continue;

    const rawTitle = (cols[iTask] ?? '').trim();
    const rawBranch = (cols[iBranch] ?? '').trim();
    const rawStage = (cols[iStage] ?? '').trim();
    const rawSection = (cols[iSection] ?? '').trim();

    if (!rawTitle || (!rawBranch && !rawStage && !rawSection)) {
      continue;
    }

    seq += 1;
    const id = `task_${String(seq).padStart(3, '0')}`;
    const { code, cleanTitle } = extractCodeAndTitle(rawTitle);
    const rawDate = (cols[iDate] ?? '').trim();
    const rawWeek = (cols[iWeek] ?? '').trim() || 'Резерв';
    const minutesParsed = parseInt((cols[iMinutes] ?? '').trim(), 10);

    tasks.push({
      id,
      rowIndex: seq,
      title: rawTitle,
      code,
      cleanTitle,
      branch: normalizeBranch(rawBranch),
      minutes: Number.isFinite(minutesParsed) && minutesParsed > 0 ? minutesParsed : 30,
      dateRaw: rawDate,
      isoDate: parseEnglishDateToIso(rawDate),
      dayOfWeek: (cols[iDay] ?? '').trim(),
      roadmapNote: (cols[iNotes] ?? '').trim(),
      materialUrl: (cols[iMaterial] ?? '').trim(),
      defaultReview: (cols[iReview] ?? '').trim().toLowerCase() === 'yes',
      week: rawWeek,
      weekNumber: parseWeekNumber(rawWeek),
      section: rawSection || 'Общее',
      defaultDone: (cols[iDone] ?? '').trim().toLowerCase() === 'yes',
      difficulty: normalizeDifficulty(cols[iDiff] ?? ''),
      stage: rawStage || 'Резерв (по желанию)',
      stageOrder: parseStageOrder(rawStage),
    });
  }

  return tasks;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportRoadmapToCsv(tasks: MergedRoadmapTask[]): string {
  const header = [
    'Задача',
    'Ветка',
    'Время (мин)',
    'Дата',
    'День',
    'Заметки',
    'Материал',
    'На повтор',
    'Неделя',
    'Раздел',
    'Сделано',
    'Сложность',
    'Этап',
  ];

  const lines = [header.join(',')];
  for (const t of tasks) {
    const noteParts: string[] = [];
    if (t.roadmapNote) noteParts.push(t.roadmapNote);
    if (t.checklistDoneCount > 0) noteParts.push(`Приёмка: ${t.checklistDoneCount}/4`);
    if (t.personalNote) noteParts.push(`Личное: ${t.personalNote}`);
    const combinedNote = noteParts.join(' | ');

    const effectiveDateStr = t.isRescheduled
      ? formatIsoToEnglishDate(t.effectiveIsoDate)
      : t.dateRaw || formatIsoToEnglishDate(t.effectiveIsoDate);

    lines.push(
      [
        t.title,
        t.branch,
        String(t.minutes),
        effectiveDateStr,
        t.effectiveDayOfWeek || t.dayOfWeek,
        combinedNote,
        t.materialUrl,
        t.review ? 'Yes' : 'No',
        t.effectiveWeek,
        t.section,
        t.done ? 'Yes' : 'No',
        t.difficulty,
        t.stage,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return '\ufeff' + lines.join('\r\n');
}
