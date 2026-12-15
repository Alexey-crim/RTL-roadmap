import React, { useState } from 'react';
import { CompetencyId } from '../types/roadmap';
import { CompetencyScore } from '../lib/levelAnalytics';

interface CompetencyRadarChartProps {
  competencies: CompetencyScore[];
  selectedSkillId: CompetencyId | null;
  onSelectSkill: (id: CompetencyId) => void;
  compact?: boolean;
}

interface ConcentricRingMeta {
  level: number;
  shortName: string;
  fillClass: string;
  strokeClass: string;
  swatchClass: string;
}

const CONCENTRIC_RINGS: ConcentricRingMeta[] = [
  {
    level: 5,
    shortName: 'YADRO',
    fillClass: 'fill-blue-50/75 dark:fill-blue-950/35',
    strokeClass: 'stroke-blue-300/90 dark:stroke-blue-700/80',
    swatchClass: 'bg-blue-100 dark:bg-blue-950/60 border-blue-300 dark:border-blue-700',
  },
  {
    level: 4,
    shortName: 'Инженер',
    fillClass: 'fill-white dark:fill-[#0F171B]',
    strokeClass: 'stroke-slate-300 dark:stroke-slate-700',
    swatchClass: 'bg-white dark:bg-[#0F171B] border-slate-300 dark:border-slate-600',
  },
  {
    level: 3,
    shortName: 'Рабочий RTL',
    fillClass: 'fill-slate-100/85 dark:fill-slate-800/50',
    strokeClass: 'stroke-slate-300/85 dark:stroke-slate-700',
    swatchClass: 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600',
  },
  {
    level: 2,
    shortName: 'Практика',
    fillClass: 'fill-white dark:fill-[#0F171B]',
    strokeClass: 'stroke-slate-200 dark:stroke-slate-700/80',
    swatchClass: 'bg-white dark:bg-[#0F171B] border-slate-200 dark:border-slate-700',
  },
  {
    level: 1,
    shortName: 'Теория',
    fillClass: 'fill-slate-100 dark:fill-slate-800/80',
    strokeClass: 'stroke-slate-300/85 dark:stroke-slate-600/80',
    swatchClass: 'bg-slate-200/70 dark:bg-slate-700/70 border-slate-300 dark:border-slate-600',
  },
];

export const CompetencyRadarChart: React.FC<CompetencyRadarChartProps> = ({
  competencies,
  selectedSkillId,
  onSelectSkill,
  compact = false,
}) => {
  const [hoveredId, setHoveredId] = useState<CompetencyId | null>(null);
  const [showProjectedLayer, setShowProjectedLayer] = useState(true);
  const [showPracticeLayer, setShowPracticeLayer] = useState(true);
  const [showTargetRing, setShowTargetRing] = useState(false);

  const count = competencies.length;
  const svgW = compact ? 440 : 480;
  const svgH = compact ? 310 : 386;
  const cx = svgW / 2;
  const cy = compact ? 155 : 192;
  const maxR = compact ? 104 : 132;

  const getPoint = (index: number, value: number): { x: number; y: number } => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    const r = (Math.max(0, Math.min(5, value)) / 5) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const toPolygonPoints = (values: number[]): string =>
    values
      .map((val, idx) => {
        const pt = getPoint(idx, val);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const effectivePoints = toPolygonPoints(competencies.map((c) => c.effectiveLevel));
  const projectedPoints = toPolygonPoints(competencies.map((c) => c.projectedTrackLevel));
  const practicePoints = toPolygonPoints(competencies.map((c) => c.autoLevel));
  const yadroTargetPoints = toPolygonPoints(competencies.map((c) => c.yadroTarget));

  const projectedAvg =
    competencies.length > 0
      ? competencies.reduce((sum, c) => sum + c.projectedTrackLevel, 0) / competencies.length
      : 0;

  const activeId = hoveredId ?? selectedSkillId ?? competencies[0]?.id ?? null;
  const activeComp = competencies.find((c) => c.id === activeId) ?? competencies[0];

  return (
    <div
      className={
        compact
          ? 'space-y-2'
          : 'bg-white dark:bg-[#0F171B] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4 h-full'
      }
    >
      {!compact && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Радар RTL-компетенций (кольца уровней 1–5)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Текущий профиль и прогноз после всего трека (
              <span className="font-mono tabular-nums font-semibold text-violet-700 dark:text-violet-400">
                ~{projectedAvg.toFixed(1)}/5
              </span>
              )
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showProjectedLayer}
                onChange={(e) => setShowProjectedLayer(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-violet-600 focus:ring-violet-500"
              />
              После трека
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showPracticeLayer}
                onChange={(e) => setShowPracticeLayer(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500"
              />
              Практика
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showTargetRing}
                onChange={(e) => setShowTargetRing(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-amber-600 focus:ring-amber-500"
              />
              Цель YADRO
            </label>
          </div>
        </div>
      )}

      {/* Vector SVG Onion / Archery-Target Concentric Radar */}
      <div className="w-full flex items-center justify-center">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className={`w-full ${compact ? 'max-w-[330px]' : 'max-w-[460px]'} h-auto overflow-visible`}
          role="img"
          aria-label="Радар 8 инженерных компетенций RTL с концентрическими кольцами уровней от 1 до 5 и прогнозом после трека"
        >
          {/* Concentric layered circular rings 5 -> 1 (onion / target bands) */}
          {CONCENTRIC_RINGS.map((ring) => {
            const r = (ring.level / 5) * maxR;
            return (
              <circle
                key={`ring-${ring.level}`}
                cx={cx}
                cy={cy}
                r={r}
                className={`${ring.fillClass} ${ring.strokeClass}`}
                strokeWidth={ring.level === 5 ? 1.4 : ring.level === 4 ? 1.2 : 1}
              />
            );
          })}

          {/* Subtle central bullseye point */}
          <circle
            cx={cx}
            cy={cy}
            r={2.5}
            className="fill-slate-300 dark:fill-slate-600"
          />

          {/* Radial axes */}
          {competencies.map((comp, idx) => {
            const outer = getPoint(idx, 5);
            const isHighlighted = comp.id === activeId;
            return (
              <line
                key={comp.id}
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                className={
                  isHighlighted
                    ? 'stroke-blue-400/90 dark:stroke-blue-500/80'
                    : 'stroke-slate-200/90 dark:stroke-slate-700/75'
                }
                strokeWidth={isHighlighted ? 1.4 : 1}
              />
            );
          })}

          {/* Ring level numbers (1..5) centered inside each concentric band along top axis */}
          {[1, 2, 3, 4, 5].map((lvl) => {
            const r = (lvl / 5) * maxR;
            const ringLabelY = cy - r + 10;
            return (
              <text
                key={`tick-${lvl}`}
                x={cx + 5}
                y={ringLabelY}
                style={{ paintOrder: 'stroke' }}
                className="fill-slate-500 dark:fill-slate-400 stroke-white dark:stroke-[#0F171B] stroke-[3px] font-mono text-[9.5px] font-semibold select-none"
              >
                {lvl}
              </text>
            );
          })}

          {/* Projected level after completing the entire track */}
          {showProjectedLayer && (
            <polygon
              points={projectedPoints}
              className="fill-violet-500/10 stroke-violet-600 dark:fill-violet-400/14 dark:stroke-violet-400 transition-all duration-200"
              strokeWidth={compact ? 1.4 : 1.8}
              strokeDasharray="6 3"
            />
          )}

          {/* Optional YADRO target benchmark polygon (4.0 / 3.5) */}
          {showTargetRing && !compact && (
            <polygon
              points={yadroTargetPoints}
              fill="none"
              className="stroke-amber-500/80 dark:stroke-amber-400/80"
              strokeWidth={1.3}
              strokeDasharray="3 3"
            />
          )}

          {/* Task-verified practice polygon */}
          {showPracticeLayer && !compact && (
            <polygon
              points={practicePoints}
              className="fill-emerald-500/12 stroke-emerald-600 dark:fill-emerald-400/15 dark:stroke-emerald-400"
              strokeWidth={1.4}
              strokeDasharray="2 2"
            />
          )}

          {/* Primary hybrid effective level polygon */}
          <polygon
            points={effectivePoints}
            className="fill-blue-600/20 stroke-blue-700 dark:fill-blue-500/24 dark:stroke-blue-400 transition-all duration-200"
            strokeWidth={2.1}
          />

          {/* Interactive vertices (projected + current) & perimeter labels */}
          {competencies.map((comp, idx) => {
            const pt = getPoint(idx, comp.effectiveLevel);
            const projPt = getPoint(idx, comp.projectedTrackLevel);
            const labelPt = getPoint(idx, compact ? 5.95 : 5.75);
            const isSelected = comp.id === selectedSkillId;
            const isHovered = comp.id === hoveredId;
            const isActive = isSelected || isHovered;
            const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
            const cos = Math.cos(angle);
            const textAnchor =
              Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
            const dy = idx === 0 ? -8 : idx === 4 ? 14 : 3;

            return (
              <g
                key={`node-${comp.id}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredId(comp.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectSkill(comp.id)}
              >
                {/* Projected post-track vertex marker */}
                {showProjectedLayer && (
                  <circle
                    cx={projPt.x}
                    cy={projPt.y}
                    r={isActive ? 4.2 : compact ? 2.4 : 3}
                    className="fill-white dark:fill-[#0F171B] stroke-violet-600 dark:stroke-violet-400"
                    strokeWidth={1.6}
                  />
                )}

                {/* Current effective level vertex marker */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 5.4 : 3.8}
                  className={
                    isActive
                      ? 'fill-blue-700 dark:fill-blue-400 stroke-white dark:stroke-[#0F171B]'
                      : 'fill-blue-600 dark:fill-blue-500 stroke-white dark:stroke-[#0F171B]'
                  }
                  strokeWidth={1.6}
                />

                <text
                  x={labelPt.x}
                  y={labelPt.y + dy}
                  textAnchor={textAnchor}
                  className={`text-[11px] font-medium select-none transition-colors ${
                    isActive
                      ? 'fill-blue-700 dark:fill-blue-400 font-semibold'
                      : 'fill-slate-700 dark:fill-slate-300'
                  }`}
                >
                  {comp.shortLabel}
                </text>

                {!compact && (
                  <text
                    x={labelPt.x}
                    y={labelPt.y + dy + 13}
                    textAnchor={textAnchor}
                    className="font-mono text-[10px] select-none"
                  >
                    <tspan className="fill-slate-600 dark:fill-slate-300 font-medium">
                      {comp.effectiveLevel.toFixed(1)}
                    </tspan>
                    {showProjectedLayer && (
                      <tspan className="fill-violet-600 dark:fill-violet-400">
                        {` → ${comp.projectedTrackLevel.toFixed(1)}`}
                      </tspan>
                    )}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact legend for Calibration Modal */}
      {compact && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-blue-700 dark:bg-blue-400 inline-block" />
            Сейчас
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-violet-600 dark:border-violet-400 inline-block" />
            После трека (~{projectedAvg.toFixed(1)})
          </span>
        </div>
      )}

      {/* Bottom Readout, Ring Scale & Legend */}
      {!compact && activeComp && (
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-white">
              {activeComp.title}
            </span>
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
              Сейчас{' '}
              <strong className="text-blue-700 dark:text-blue-400">
                {activeComp.effectiveLevel.toFixed(1)}
              </strong>
              {' → '}
              <strong className="text-violet-700 dark:text-violet-400">
                {activeComp.projectedTrackLevel.toFixed(1)}
              </strong>
              {activeComp.projectedGain > 0 && (
                <span className="text-slate-400"> (+{activeComp.projectedGain.toFixed(1)})</span>
              )}
              {' · '}База {activeComp.selfLevel}
              {' · '}Практ. {activeComp.autoLevel.toFixed(1)}
            </span>
          </div>

          {/* Series legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-blue-700 dark:bg-blue-400 inline-block" />
              Текущий уровень
            </span>
            {showProjectedLayer && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-violet-600 dark:border-violet-400 inline-block" />
                После всего трека
              </span>
            )}
            {showPracticeLayer && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-emerald-600 dark:border-emerald-400 inline-block" />
                Практика
              </span>
            )}
            {showTargetRing && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t border-dashed border-amber-500 dark:border-amber-400 inline-block" />
                Ориентир YADRO
              </span>
            )}
          </div>

          {/* Concentric ring zone legend (1..5) */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-400 dark:text-slate-500">Кольца:</span>
            {[...CONCENTRIC_RINGS].reverse().map((ring) => (
              <span key={ring.level} className="inline-flex items-center gap-1">
                <span
                  className={`w-2.5 h-2.5 rounded-full border inline-block shrink-0 ${ring.swatchClass}`}
                />
                <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                  {ring.level}
                </span>
                <span>{ring.shortName}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
