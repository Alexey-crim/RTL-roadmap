import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Check } from 'lucide-react';
import { CompetencyId } from '../types/roadmap';
import { CompetencyScore, LevelHistoryPoint } from '../lib/levelAnalytics';
import { formatIsoDateRu } from '../lib/csvParser';

interface LevelHistoryChartProps {
  actualPoints: LevelHistoryPoint[];
  projectedPoints: LevelHistoryPoint[];
  competencies: CompetencyScore[];
  selectedSkillId: CompetencyId | null;
  savingSnapshot: boolean;
  onRecordSnapshot: () => void;
}

export const LevelHistoryChart: React.FC<LevelHistoryChartProps> = ({
  actualPoints,
  projectedPoints,
  competencies,
  selectedSkillId,
  savingSnapshot,
  onRecordSnapshot,
}) => {
  const [metricScope, setMetricScope] = useState<'overall' | CompetencyId>('overall');
  const [showProjection, setShowProjection] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const effectiveScope: 'overall' | CompetencyId =
    metricScope === 'overall' ? 'overall' : metricScope;

  const getValue = (pt: LevelHistoryPoint): number => {
    if (effectiveScope === 'overall') return pt.overallLevel;
    return pt.skillScores[effectiveScope] ?? 0;
  };

  const allDisplayPoints = useMemo(() => {
    return showProjection ? [...actualPoints, ...projectedPoints] : actualPoints;
  }, [actualPoints, projectedPoints, showProjection]);

  const svgW = 760;
  const svgH = 220;
  const padL = 36;
  const padR = 20;
  const padT = 16;
  const padB = 30;
  const innerW = svgW - padL - padR;
  const innerH = svgH - padT - padB;

  const totalCount = Math.max(1, allDisplayPoints.length);
  const xAt = (idx: number) => {
    if (totalCount === 1) return padL + innerW / 2;
    return padL + (idx / (totalCount - 1)) * innerW;
  };
  const yAt = (val: number) => padT + innerH - (Math.max(0, Math.min(5, val)) / 5) * innerH;

  const actualCoords = actualPoints.map((pt, idx) => ({
    pt,
    idx,
    x: xAt(idx),
    y: yAt(getValue(pt)),
    val: getValue(pt),
  }));

  const projectedCoords = showProjection
    ? projectedPoints.map((pt, pIdx) => {
        const idx = actualPoints.length + pIdx;
        return {
          pt,
          idx,
          x: xAt(idx),
          y: yAt(getValue(pt)),
          val: getValue(pt),
        };
      })
    : [];

  const actualLinePath = actualCoords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const actualAreaPath =
    actualCoords.length >= 2
      ? `${actualLinePath} L ${actualCoords[actualCoords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${actualCoords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const projectionLinePath =
    actualCoords.length > 0 && projectedCoords.length > 0
      ? [actualCoords[actualCoords.length - 1], ...projectedCoords]
          .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(' ')
      : '';

  const allCoords = [...actualCoords, ...projectedCoords];
  const inspected =
    hoveredIdx !== null && allCoords[hoveredIdx]
      ? allCoords[hoveredIdx]
      : actualCoords[actualCoords.length - 1] ?? null;

  const handleClickRecord = () => {
    onRecordSnapshot();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  return (
    <section className="surface-card p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            График роста уровня по времени
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Динамика по шкале 0–5 на основе ваших калибровок, сохранённых срезов и выполнения плана
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Выбрать метрику для графика роста"
            value={metricScope}
            onChange={(e) => setMetricScope(e.target.value as 'overall' | CompetencyId)}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="overall">Общий уровень RTL</option>
            {competencies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortLabel} ({c.effectiveLevel.toFixed(1)})
              </option>
            ))}
          </select>

          {selectedSkillId && metricScope !== selectedSkillId && (
            <button
              type="button"
              onClick={() => setMetricScope(selectedSkillId)}
              className="text-xs text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Показать выбранный с радара
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showProjection}
              onChange={(e) => setShowProjection(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-blue-700 focus:ring-blue-600"
            />
            Прогноз
          </label>

          <button
            type="button"
            disabled={savingSnapshot}
            onClick={handleClickRecord}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {justSaved ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Срез сохранён
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5" />
                Зафиксировать срез
              </>
            )}
          </button>
        </div>
      </div>

      {/* Vector SVG Timeline */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full min-w-[520px] h-auto"
          role="img"
          aria-label="График роста инженерного уровня от 0 до 5 по времени"
        >
          {/* Horizontal grid lines 0..5 */}
          {[0, 1, 2, 3, 4, 5].map((lvl) => {
            const y = yAt(lvl);
            return (
              <g key={lvl}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  className={
                    lvl === 4
                      ? 'stroke-amber-300/80 dark:stroke-amber-500/40'
                      : 'stroke-slate-200 dark:stroke-slate-800'
                  }
                  strokeDasharray={lvl === 4 ? '4 3' : undefined}
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="font-mono text-[10px] fill-slate-400 dark:fill-slate-500"
                >
                  {lvl}.0
                </text>
              </g>
            );
          })}

          {/* YADRO 4.0 label */}
          <text
            x={svgW - padR}
            y={yAt(4) - 4}
            textAnchor="end"
            className="text-[10px] fill-amber-600 dark:fill-amber-400 font-medium"
          >
            Ориентир YADRO (4.0)
          </text>

          {/* Filled area under actual points */}
          {actualAreaPath && (
            <path
              d={actualAreaPath}
              className="fill-blue-600/10 dark:fill-blue-500/15"
            />
          )}

          {/* Dashed projection line */}
          {projectionLinePath && (
            <path
              d={projectionLinePath}
              fill="none"
              className="stroke-slate-400 dark:stroke-slate-500"
              strokeWidth={1.6}
              strokeDasharray="5 4"
            />
          )}

          {/* Solid actual progress line */}
          {actualCoords.length >= 2 && (
            <path
              d={actualLinePath}
              fill="none"
              className="stroke-blue-700 dark:stroke-blue-400"
              strokeWidth={2.2}
            />
          )}

          {/* Interactive data points */}
          {allCoords.map((c) => {
            const isProj = c.pt.kind === 'projected';
            const isActive = hoveredIdx === c.idx;
            return (
              <g
                key={c.pt.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(c.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={12}
                  fill="transparent"
                />
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isActive ? 5.5 : isProj ? 3.5 : 4.2}
                  className={
                    isProj
                      ? 'fill-white dark:fill-[#0F171B] stroke-slate-400 dark:stroke-slate-500'
                      : 'fill-blue-700 dark:fill-blue-400 stroke-white dark:stroke-[#0F171B]'
                  }
                  strokeWidth={1.8}
                />
                <text
                  x={c.x}
                  y={svgH - 8}
                  textAnchor="middle"
                  className="font-mono text-[10px] fill-slate-500 dark:fill-slate-400"
                >
                  {formatIsoDateRu(c.pt.date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Point inspector footer */}
      {inspected && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
              {formatIsoDateRu(inspected.pt.date)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{inspected.pt.sourceLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Уровень:{' '}
              <strong className="text-blue-700 dark:text-blue-400">
                {inspected.val.toFixed(1)} / 5.0
              </strong>
            </span>
          </div>

          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            {inspected.pt.kind === 'projected'
              ? 'Расчётная траектория при прохождении плана до 31 мая'
              : `Практика: ${inspected.pt.autoLevel.toFixed(1)} · Самооценка: ${inspected.pt.selfAvg.toFixed(1)} · Задач: ${inspected.pt.completedTasks}`}
          </span>
        </div>
      )}
    </section>
  );
};
