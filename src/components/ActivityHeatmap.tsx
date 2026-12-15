import React, { useState } from 'react';
import { HeatmapCellStatus, HeatmapDayCell } from '../lib/analytics';
import { formatDuration, formatIsoDateFullRu } from '../lib/csvParser';

interface ActivityHeatmapProps {
  weeks: HeatmapDayCell[][];
  monthMarkers: { weekIndex: number; label: string }[];
  activeDaysCount: number;
  fullyCompletedDaysCount: number;
  onSelectDay: (weekName: string, isoDate: string) => void;
}

const WEEKDAY_ROWS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function getCellClass(status: HeatmapCellStatus, isToday: boolean): string {
  const ring = isToday
    ? 'ring-2 ring-blue-600 dark:ring-blue-400 ring-offset-1 ring-offset-[#FAFDFD] dark:ring-offset-[#0F171B]'
    : '';

  switch (status) {
    case 'outside':
      return `bg-transparent border border-transparent ${ring}`;
    case 'empty':
      return `bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/70 ${ring}`;
    case 'done_high':
      return `bg-emerald-600 dark:bg-emerald-500 border border-emerald-700/20 ${ring}`;
    case 'done_med':
      return `bg-emerald-500 dark:bg-emerald-600 border border-emerald-600/20 ${ring}`;
    case 'done_low':
      return `bg-emerald-300 dark:bg-emerald-700 border border-emerald-400/30 ${ring}`;
    case 'partial':
      return `bg-blue-500 dark:bg-blue-500 border border-blue-600/30 ${ring}`;
    case 'overdue':
      return `bg-amber-300/80 dark:bg-amber-700/70 border border-amber-400/60 dark:border-amber-600/60 ${ring}`;
    case 'planned_high':
      return `bg-slate-200 dark:bg-slate-700 border border-slate-300/60 dark:border-slate-600/60 ${ring}`;
    case 'planned_low':
      return `bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 ${ring}`;
  }
}

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({
  weeks,
  monthMarkers,
  activeDaysCount,
  fullyCompletedDaysCount,
  onSelectDay,
}) => {
  const [hoveredCell, setHoveredCell] = useState<HeatmapDayCell | null>(null);

  // Default inspector cell: today's cell if present
  const todayCell =
    weeks.flat().find((c) => c.isToday) ?? weeks[0]?.[1] ?? null;
  const inspected = hoveredCell ?? todayCell;

  const monthByWeek = new Map<number, string>();
  for (const m of monthMarkers) {
    monthByWeek.set(m.weekIndex, m.label);
  }

  return (
    <section className="surface-card p-6 flex flex-col justify-between gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Тепловая карта на 27 недель
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Нагрузка и выполнение по дням (1 дек 2026 — 31 мая 2027) · клик открывает день
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
          Закрыто дней: <strong className="text-emerald-700 dark:text-emerald-400">{fullyCompletedDaysCount}</strong>
          {activeDaysCount > fullyCompletedDaysCount ? ` (${activeDaysCount} акт.)` : ''}
        </div>
      </div>

      {/* 27 x 7 Matrix */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-[495px] w-full">
          {/* Month headers row */}
          <div className="flex items-center mb-1.5 pl-7">
            <div className="grid grid-cols-[repeat(27,minmax(0,1fr))] gap-[3px] flex-1">
              {weeks.map((_, wIdx) => (
                <div
                  key={wIdx}
                  className="text-[10px] font-mono text-slate-400 dark:text-slate-500 leading-none overflow-visible whitespace-nowrap"
                >
                  {monthByWeek.get(wIdx) ?? ''}
                </div>
              ))}
            </div>
          </div>

          {/* 7 Weekday rows */}
          <div className="space-y-[3px]">
            {WEEKDAY_ROWS.map((dayLabel, dIdx) => (
              <div key={dayLabel} className="flex items-center gap-1.5">
                <span className="w-5 text-[10px] font-mono text-slate-400 dark:text-slate-500 text-right shrink-0">
                  {dIdx % 2 === 0 ? dayLabel : ''}
                </span>
                <div className="grid grid-cols-[repeat(27,minmax(0,1fr))] gap-[3px] flex-1">
                  {weeks.map((col, wIdx) => {
                    const cell = col[dIdx];
                    const disabled = cell.status === 'outside';
                    return (
                      <button
                        key={`${wIdx}-${dIdx}`}
                        type="button"
                        disabled={disabled}
                        onMouseEnter={() => !disabled && setHoveredCell(cell)}
                        onFocus={() => !disabled && setHoveredCell(cell)}
                        onClick={() => !disabled && onSelectDay(cell.weekName, cell.isoDate)}
                        aria-label={`${formatIsoDateFullRu(cell.isoDate)} (${cell.dayOfWeek}): выполнено ${cell.completedTasks} из ${cell.totalTasks}`}
                        className={`aspect-square w-full min-w-[12px] rounded-[3px] transition-transform duration-100 ${
                          disabled ? 'pointer-events-none' : 'hover:scale-115 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600'
                        } ${getCellClass(cell.status, cell.isToday)}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Week index footer row */}
          <div className="flex items-center mt-1.5 pl-7">
            <div className="grid grid-cols-[repeat(27,minmax(0,1fr))] gap-[3px] flex-1">
              {weeks.map((_, wIdx) => (
                <div
                  key={wIdx}
                  className="text-[9px] font-mono text-slate-400 dark:text-slate-500 leading-none text-center"
                >
                  {wIdx === 0 || (wIdx + 1) % 5 === 0 || wIdx === 26 ? wIdx + 1 : ''}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Day Inspector + Explicit Legend */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
        {inspected && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {formatIsoDateFullRu(inspected.isoDate)} ({inspected.dayOfWeek})
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span className="text-slate-500 dark:text-slate-400">{inspected.weekName}</span>
              {inspected.isToday && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="font-medium text-blue-700 dark:text-blue-400">Сегодня</span>
                </>
              )}
            </div>

            <div className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
              {inspected.totalTasks > 0 ? (
                <>
                  {inspected.completedTasks}/{inspected.totalTasks} зад. ·{' '}
                  {formatDuration(inspected.totalMinutes)}
                  {inspected.overdueTasks > 0 && (
                    <span className="text-amber-700 dark:text-amber-400 ml-1.5">
                      (просрочено {inspected.overdueTasks})
                    </span>
                  )}
                </>
              ) : (
                <span className="text-slate-400">Выходной / нет задач</span>
              )}
            </div>
          </div>
        )}

        {/* Explicit text legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-600 dark:bg-emerald-500 inline-block" />
            Выполнено
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-blue-500 inline-block" />
            В процессе
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-300 dark:bg-amber-700 inline-block" />
            Просрочено
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-slate-200 dark:bg-slate-700 inline-block" />
            По плану
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] border-2 border-blue-700 dark:border-blue-400 inline-block" />
            Сегодня
          </span>
        </div>
      </div>
    </section>
  );
};
