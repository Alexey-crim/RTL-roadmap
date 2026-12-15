import React, { useMemo, useState } from 'react';
import { PaceWeekPoint } from '../lib/analytics';
import { formatIsoDateRu } from '../lib/csvParser';

type PaceMetric = 'tasks' | 'hours';

interface PaceChartProps {
  points: PaceWeekPoint[];
  currentWeekNumber: number;
  projectedFinishIso: string | null;
  onSelectWeek: (weekName: string) => void;
}

export const PaceChart: React.FC<PaceChartProps> = ({
  points,
  currentWeekNumber,
  projectedFinishIso,
  onSelectWeek,
}) => {
  const [metric, setMetric] = useState<PaceMetric>('tasks');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const width = 620;
    const height = 228;
    const padLeft = 44;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const getPlanned = (p: PaceWeekPoint) =>
      metric === 'tasks' ? p.plannedTasksCumulative : p.plannedHoursCumulative;
    const getActual = (p: PaceWeekPoint) =>
      metric === 'tasks' ? p.actualTasksCumulative : p.actualHoursCumulative;

    const maxValRaw = Math.max(
      1,
      ...points.map((p) => Math.max(getPlanned(p), getActual(p)))
    );
    const step =
      metric === 'tasks'
        ? Math.ceil(maxValRaw / 4 / 25) * 25 || 25
        : Math.ceil(maxValRaw / 4 / 20) * 20 || 20;
    const yMax = Math.max(step * 4, maxValRaw);

    const xForIndex = (idx: number) =>
      padLeft + (points.length > 1 ? (idx / (points.length - 1)) * innerW : 0);
    const yForValue = (val: number) =>
      padTop + innerH - (val / yMax) * innerH;

    const plannedPath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(getPlanned(p)).toFixed(1)}`)
      .join(' ');

    // Find last week that has either actual progress or is <= currentWeekNumber
    const currentIdx = Math.max(
      0,
      Math.min(points.length - 1, currentWeekNumber - 1)
    );
    let lastActiveIdx = currentIdx;
    for (let i = currentIdx; i < points.length; i++) {
      if (
        metric === 'tasks'
          ? points[i].weekCompletedTasks > 0
          : points[i].weekCompletedHours > 0
      ) {
        lastActiveIdx = i;
      }
    }

    const actualSlice = points.slice(0, lastActiveIdx + 1);
    const actualPath = actualSlice
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(getActual(p)).toFixed(1)}`)
      .join(' ');

    const actualAreaPath =
      actualSlice.length > 0
        ? `${actualPath} L ${xForIndex(actualSlice.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${xForIndex(0).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
        : '';

    // Linear pace projection from current point to end of chart
    const lastActualVal = actualSlice.length > 0 ? getActual(actualSlice[actualSlice.length - 1]) : 0;
    const weeksElapsed = Math.max(1, lastActiveIdx + 1);
    const pacePerWeek = lastActualVal / weeksElapsed;
    let projectionPath = '';
    if (lastActualVal > 0 && lastActiveIdx < points.length - 1) {
      const endProjectedVal = Math.min(
        yMax,
        lastActualVal + pacePerWeek * (points.length - 1 - lastActiveIdx)
      );
      projectionPath = `M ${xForIndex(lastActiveIdx).toFixed(1)} ${yForValue(lastActualVal).toFixed(1)} L ${xForIndex(points.length - 1).toFixed(1)} ${yForValue(endProjectedVal).toFixed(1)}`;
    }

    const yTicks = [0, step, step * 2, step * 3, yMax];
    const xTickIndices = [0, 4, 8, 12, 16, 20, 26].filter((i) => i < points.length);

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerW,
      innerH,
      yMax,
      yTicks,
      xTickIndices,
      plannedPath,
      actualPath,
      actualAreaPath,
      projectionPath,
      currentIdx,
      lastActiveIdx,
      xForIndex,
      yForValue,
      getPlanned,
      getActual,
    };
  }, [points, metric, currentWeekNumber]);

  const activePointIdx = hoveredIdx !== null ? hoveredIdx : chart.currentIdx;
  const activePoint = points[activePointIdx];
  const activePlanned = activePoint ? chart.getPlanned(activePoint) : 0;
  const activeActual = activePoint ? chart.getActual(activePoint) : 0;
  const activeDelta = Number((activeActual - activePlanned).toFixed(1));
  const unitSuffix = metric === 'tasks' ? 'зад.' : 'ч';

  return (
    <section className="surface-card p-6 flex flex-col justify-between gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            График темпа: план против факта
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Накопительный прогресс по неделям Н01–Н27 до 31 мая 2027
            {projectedFinishIso ? ` · прогноз: ${formatIsoDateRu(projectedFinishIso)}` : ''}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setMetric('tasks')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              metric === 'tasks'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Задачи
          </button>
          <button
            type="button"
            onClick={() => setMetric('hours')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              metric === 'hours'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Часы
          </button>
        </div>
      </div>

      {/* SVG Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="w-full h-auto min-w-[460px] select-none"
          role="img"
          aria-label="График темпа выполнения программы план против факта по 27 неделям"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="paceActualFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {chart.yTicks.map((val, i) => {
            const y = chart.yForValue(val);
            return (
              <g key={i}>
                <line
                  x1={chart.padLeft}
                  y1={y}
                  x2={chart.width - chart.padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={chart.padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
                >
                  {Math.round(val)}
                </text>
              </g>
            );
          })}

          {/* Today vertical marker */}
          {points[chart.currentIdx] && (
            <g>
              <line
                x1={chart.xForIndex(chart.currentIdx)}
                y1={chart.padTop}
                x2={chart.xForIndex(chart.currentIdx)}
                y2={chart.padTop + chart.innerH}
                className="stroke-blue-400/70 dark:stroke-blue-500/60"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={chart.xForIndex(chart.currentIdx) + 4}
                y={chart.padTop + 10}
                className="fill-blue-700 dark:fill-blue-400 font-mono text-[9.5px] font-medium"
              >
                Сегодня
              </text>
            </g>
          )}

          {/* Planned cumulative line (dashed) */}
          <path
            d={chart.plannedPath}
            fill="none"
            className="stroke-slate-400 dark:stroke-slate-500"
            strokeWidth="1.75"
            strokeDasharray="4 3"
          />

          {/* Projected trend line */}
          {chart.projectionPath && (
            <path
              d={chart.projectionPath}
              fill="none"
              className="stroke-blue-400/80 dark:stroke-blue-400/70"
              strokeWidth="1.5"
              strokeDasharray="2 3"
            />
          )}

          {/* Actual area & line */}
          {chart.actualAreaPath && (
            <path d={chart.actualAreaPath} fill="url(#paceActualFill)" />
          )}
          {chart.actualPath && (
            <path
              d={chart.actualPath}
              fill="none"
              className="stroke-blue-700 dark:stroke-blue-500"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Hovered crosshair & active dots */}
          {activePoint && (
            <g>
              <line
                x1={chart.xForIndex(activePointIdx)}
                y1={chart.padTop}
                x2={chart.xForIndex(activePointIdx)}
                y2={chart.padTop + chart.innerH}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth="1"
              />
              <circle
                cx={chart.xForIndex(activePointIdx)}
                cy={chart.yForValue(activePlanned)}
                r="3.5"
                className="fill-white dark:fill-slate-900 stroke-slate-500 dark:stroke-slate-400"
                strokeWidth="1.75"
              />
              {activePointIdx <= chart.lastActiveIdx && (
                <circle
                  cx={chart.xForIndex(activePointIdx)}
                  cy={chart.yForValue(activeActual)}
                  r="4"
                  className="fill-blue-700 dark:fill-blue-500 stroke-white dark:stroke-slate-900"
                  strokeWidth="1.75"
                />
              )}
            </g>
          )}

          {/* X-axis week ticks */}
          {chart.xTickIndices.map((idx) => (
            <text
              key={idx}
              x={chart.xForIndex(idx)}
              y={chart.height - 8}
              textAnchor="middle"
              className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px]"
            >
              {points[idx].shortLabel}
            </text>
          ))}

          {/* Interactive column hit zones */}
          {points.map((p, idx) => {
            const colW = chart.innerW / Math.max(1, points.length - 1);
            const x = chart.xForIndex(idx) - colW / 2;
            return (
              <rect
                key={p.weekNumber}
                x={Math.max(chart.padLeft, x)}
                y={chart.padTop}
                width={colW}
                height={chart.innerH}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => onSelectWeek(p.weekName)}
              />
            );
          })}
        </svg>
      </div>

      {/* Live readout & explicit legend */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        {activePoint ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
            <button
              type="button"
              onClick={() => onSelectWeek(activePoint.weekName)}
              className="font-sans font-semibold text-blue-700 dark:text-blue-400 hover:underline"
            >
              {activePoint.weekName}
            </button>
            <span className="text-slate-500 dark:text-slate-400">
              до {formatIsoDateRu(activePoint.endIsoDate)}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <span className="text-slate-700 dark:text-slate-200">
              План: {activePlanned} {unitSuffix}
            </span>
            {activePointIdx <= chart.lastActiveIdx && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className="text-blue-700 dark:text-blue-400 font-semibold">
                  Факт: {activeActual} {unitSuffix}
                </span>
                <span
                  className={
                    activeDelta >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }
                >
                  ({activeDelta >= 0 ? `+${activeDelta}` : activeDelta})
                </span>
              </>
            )}
          </div>
        ) : null}

        <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-blue-700 dark:bg-blue-500 inline-block" />
            Факт
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t border-dashed border-slate-400 dark:border-slate-500 inline-block" />
            План
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t border-dotted border-blue-400 inline-block" />
            Прогноз
          </span>
        </div>
      </div>
    </section>
  );
};
