import React, { useMemo, useState } from 'react';
import { Layers, SlidersHorizontal, Sparkles } from 'lucide-react';
import { CompetencyId, SkillRatingsMap } from '../types/roadmap';
import { CompetencyScore } from '../lib/levelAnalytics';
import {
  BoostPackStatus,
  CAREER_GRADES,
  CareerGradeDefinition,
  MarketBoostPackId,
  SELECTABLE_GRADE_IDS,
  SelectableGradeId,
} from '../lib/careerGrades';

export type AtlasSelection =
  | { kind: 'skill'; id: CompetencyId }
  | { kind: 'boost'; id: MarketBoostPackId };

interface CompetencyAtlasMapProps {
  competencies: CompetencyScore[];
  selection: AtlasSelection;
  onSelect: (sel: AtlasSelection) => void;
  targetGradeId: SelectableGradeId;
  onChangeTargetGrade: (gradeId: SelectableGradeId) => void;
  simulatorActive: boolean;
  simulatedScores: SkillRatingsMap;
  onToggleSimulator: () => void;
  boostStatuses: BoostPackStatus[];
}

interface RingVisual {
  grade: CareerGradeDefinition;
  rNorm: number; // 0..1
  fillLight: string;
  fillDark: string;
  strokeClass: string;
  isSelectedGrade: boolean;
}

export const CompetencyAtlasMap: React.FC<CompetencyAtlasMapProps> = ({
  competencies,
  selection,
  onSelect,
  targetGradeId,
  onChangeTargetGrade,
  simulatorActive,
  simulatedScores,
  onToggleSimulator,
  boostStatuses,
}) => {
  const [hoveredSkillId, setHoveredSkillId] = useState<CompetencyId | null>(null);
  const [hoveredBoostId, setHoveredBoostId] = useState<MarketBoostPackId | null>(null);
  const [viewMode, setViewMode] = useState<'volumetric' | 'flat'>('volumetric');
  const [showProjected, setShowProjected] = useState(true);
  const [showGradeOverlay, setShowGradeOverlay] = useState(true);

  const count = competencies.length;
  const isVolumetric = viewMode === 'volumetric';
  const yScale = isVolumetric ? 0.82 : 1;
  const liftY = isVolumetric ? 11 : 0;

  const svgW = 620;
  const svgH = isVolumetric ? 470 : 500;
  const cx = svgW / 2;
  const cy = isVolumetric ? 236 : 252;
  const maxR = isVolumetric ? 178 : 172;

  const targetGrade = useMemo(
    () => CAREER_GRADES.find((g) => g.id === targetGradeId) ?? CAREER_GRADES[2],
    [targetGradeId]
  );

  const projectPoint = (
    angle: number,
    value: number,
    elevation = 0
  ): { x: number; y: number } => {
    const r = (Math.max(0, Math.min(6.4, value)) / 5) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle) * yScale - elevation,
    };
  };

  const getAxisAngle = (index: number): number => -Math.PI / 2 + (index * 2 * Math.PI) / count;

  const getAxisPoint = (index: number, value: number, elevation = 0) =>
    projectPoint(getAxisAngle(index), value, elevation);

  const toPoly = (values: number[], elevation = 0): string =>
    values
      .map((val, idx) => {
        const pt = getAxisPoint(idx, val, elevation);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const buildWedgePath = (index: number): string => {
    const halfStep = Math.PI / count;
    const a1 = getAxisAngle(index) - halfStep;
    const a2 = getAxisAngle(index) + halfStep;
    const p1 = projectPoint(a1, 5);
    const p2 = projectPoint(a2, 5);
    const rx = maxR;
    const ry = maxR * yScale;
    return `M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)} Z`;
  };

  // Concentric grade rings from outer (Senior) to inner (Start)
  const ringVisuals: RingVisual[] = useMemo(() => {
    const ordered = [...CAREER_GRADES].reverse();
    const styles: Record<string, { light: string; dark: string; stroke: string }> = {
      senior: {
        light: 'fill-blue-50/75',
        dark: 'dark:fill-blue-950/35',
        stroke: 'stroke-blue-300/90 dark:stroke-blue-700/80',
      },
      middle: {
        light: 'fill-white',
        dark: 'dark:fill-[#0F171B]',
        stroke: 'stroke-slate-300 dark:stroke-slate-700',
      },
      junior_plus: {
        light: 'fill-slate-100/80',
        dark: 'dark:fill-slate-800/45',
        stroke: 'stroke-slate-300/90 dark:stroke-slate-700',
      },
      junior: {
        light: 'fill-white',
        dark: 'dark:fill-[#0F171B]',
        stroke: 'stroke-slate-300/80 dark:stroke-slate-700/90',
      },
      intern: {
        light: 'fill-slate-100/85',
        dark: 'dark:fill-slate-800/60',
        stroke: 'stroke-slate-300/80 dark:stroke-slate-700',
      },
      start: {
        light: 'fill-slate-100',
        dark: 'dark:fill-slate-800/85',
        stroke: 'stroke-slate-300/90 dark:stroke-slate-600/80',
      },
    };

    return ordered.map((grade) => {
      const s = styles[grade.id] ?? styles.start;
      return {
        grade,
        rNorm: grade.ringValue / 5,
        fillLight: s.light,
        fillDark: s.dark,
        strokeClass: s.stroke,
        isSelectedGrade: grade.id === targetGradeId,
      };
    });
  }, [targetGradeId]);

  const effectiveValues = competencies.map((c) => c.effectiveLevel);
  const projectedValues = competencies.map((c) => c.projectedTrackLevel);
  const targetValues = competencies.map((c) => targetGrade.targets[c.id]);
  const simulatedValues = competencies.map((c) => simulatedScores[c.id] ?? c.effectiveLevel);

  const effectiveShadowPoly = toPoly(effectiveValues, 0);
  const effectiveElevatedPoly = toPoly(effectiveValues, liftY);
  const projectedPoly = toPoly(projectedValues, liftY * 0.45);
  const targetPoly = toPoly(targetValues, liftY * 0.25);
  const simulatedPoly = toPoly(simulatedValues, liftY * 1.15);

  const activeSkillId =
    hoveredSkillId ?? (selection.kind === 'skill' ? selection.id : null);

  // Satellite placement on bottom-left and bottom-right outer perimeter
  const satellites = useMemo(() => {
    return boostStatuses.map((status) => {
      const isLeft = status.pack.id === 'sdc_sta';
      const satX = isLeft ? 78 : svgW - 78;
      const satY = isVolumetric ? svgH - 36 : svgH - 34;
      const anchorIndex = isLeft ? 0 : 7; // link visually toward timing / project
      const anchorPt = getAxisPoint(anchorIndex, 5, 0);
      return {
        status,
        x: satX,
        y: satY,
        anchorX: anchorPt.x,
        anchorY: anchorPt.y,
        isLeft,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boostStatuses, isVolumetric, svgH, svgW]);

  return (
    <div className="surface-card p-6 flex flex-col justify-between gap-4 h-full">
      {/* Top Controls Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Интерактивная карта грейдов, компетенций и ЗП (Москва / СПб)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Нажмите на любой сектор или сателлит, чтобы увидеть требования YADRO / Syntacore и задачи CSV
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* 2.5D Volumetric vs Flat Blueprint toggle */}
            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('volumetric')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'volumetric'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                Объём 2.5D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('flat')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'flat'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                План
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleSimulator}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                simulatorActive
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {simulatorActive ? 'Симулятор вкл.' : 'Симулятор ЗП'}
            </button>
          </div>
        </div>

        {/* Grade Switcher Bar (Стажёр -> Senior with Moscow/SPb net salaries) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
            {SELECTABLE_GRADE_IDS.map((gid) => {
              const g = CAREER_GRADES.find((item) => item.id === gid)!;
              const isSelected = targetGradeId === gid;
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => onChangeTargetGrade(gid)}
                  className={`px-2.5 py-1.5 rounded-md text-xs transition-colors whitespace-nowrap flex items-baseline gap-1.5 ${
                    isSelected
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{g.shortLabel}</span>
                  <span
                    className={`font-mono tabular-nums text-[10px] ${
                      isSelected
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {g.shortSalaryLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs shrink-0">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showProjected}
                onChange={(e) => setShowProjected(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-violet-600 focus:ring-violet-500"
              />
              После трека
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={showGradeOverlay}
                onChange={(e) => setShowGradeOverlay(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 text-amber-600 focus:ring-amber-500"
              />
              Порог грейда
            </label>
          </div>
        </div>
      </div>

      {/* Volumetric SVG Career Atlas Canvas */}
      <div className="w-full flex items-center justify-center relative">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full max-w-[610px] h-auto overflow-visible"
          role="img"
          aria-label="Объёмная интерактивная карта компетенций, грейдов и зарплат RTL в Москве и Санкт-Петербурге"
        >
          <defs>
            <linearGradient id="atlasBlueFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0.14" />
            </linearGradient>
            <linearGradient id="atlasSimFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.12" />
            </linearGradient>
            <linearGradient id="atlasProjFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.20" />
              <stop offset="100%" stopColor="#0891B2" stopOpacity="0.06" />
            </linearGradient>
            <radialGradient id="atlasBaseRim" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#2A444A" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#0B1317" stopOpacity="0.56" />
            </radialGradient>
            <filter id="atlasDropShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#041013" floodOpacity="0.24" />
            </filter>
            <filter id="atlasPolyGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#14B8A6" floodOpacity="0.30" />
            </filter>
          </defs>

          {/* 2.5D Extruded Base Platform Depth Stack */}
          {isVolumetric && (
            <g aria-hidden="true">
              {/* Soft ground ambient ellipse */}
              <ellipse
                cx={cx}
                cy={cy + 20}
                rx={maxR + 4}
                ry={(maxR + 4) * yScale}
                className="fill-slate-900/7 dark:fill-black/45"
              />
              {/* Extruded side bevel thickness */}
              <ellipse
                cx={cx}
                cy={cy + 10}
                rx={maxR}
                ry={maxR * yScale}
                fill="url(#atlasBaseRim)"
                className="stroke-slate-300/80 dark:stroke-slate-700"
                strokeWidth={1.2}
              />
              {/* Subtle second lip for crisp architectural thickness */}
              <ellipse
                cx={cx}
                cy={cy + 5}
                rx={maxR}
                ry={maxR * yScale}
                className="fill-slate-200/85 dark:fill-slate-800/90 stroke-slate-300 dark:stroke-slate-700"
                strokeWidth={1}
              />
            </g>
          )}

          {/* Concentric Grade & Salary Elevation Rings (Senior -> Start) */}
          {ringVisuals.map((rv) => {
            const rx = rv.rNorm * maxR;
            const ry = rx * yScale;
            return (
              <ellipse
                key={`grade-ring-${rv.grade.id}`}
                cx={cx}
                cy={cy}
                rx={rx}
                ry={ry}
                className={`${rv.fillLight} ${rv.fillDark} ${
                  rv.isSelectedGrade
                    ? 'stroke-amber-500/80 dark:stroke-amber-400/75'
                    : rv.strokeClass
                } transition-colors duration-200`}
                strokeWidth={
                  rv.isSelectedGrade ? 1.8 : rv.grade.id === 'senior' ? 1.4 : 1
                }
              />
            );
          })}

          {/* Interactive Radial Sector Wedges (Click / Hover hit zones) */}
          {competencies.map((comp, idx) => {
            const isSelected = selection.kind === 'skill' && selection.id === comp.id;
            const isHovered = hoveredSkillId === comp.id;
            const isActive = isSelected || isHovered;
            return (
              <path
                key={`wedge-${comp.id}`}
                d={buildWedgePath(idx)}
                onClick={() => onSelect({ kind: 'skill', id: comp.id })}
                onMouseEnter={() => setHoveredSkillId(comp.id)}
                onMouseLeave={() => setHoveredSkillId(null)}
                className={`cursor-pointer transition-colors duration-150 ${
                  isSelected
                    ? 'fill-blue-600/10 dark:fill-blue-400/12'
                    : isHovered
                      ? 'fill-blue-600/6 dark:fill-blue-400/8'
                      : 'fill-transparent'
                }`}
              />
            );
          })}

          {/* Radial Axis Spokes */}
          {competencies.map((comp, idx) => {
            const outer = getAxisPoint(idx, 5, 0);
            const isActive = activeSkillId === comp.id;
            return (
              <line
                key={`spoke-${comp.id}`}
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                className={
                  isActive
                    ? 'stroke-blue-500/85 dark:stroke-blue-400/85'
                    : 'stroke-slate-200/90 dark:stroke-slate-700/75'
                }
                strokeWidth={isActive ? 1.5 : 1}
              />
            );
          })}

          {/* Center Core Anchor */}
          <circle
            cx={cx}
            cy={cy}
            r={3}
            className="fill-slate-400 dark:fill-slate-500"
          />

          {/* Concentric Ring Grade & Salary Labels along clean top-right corridor */}
          {CAREER_GRADES.filter((g) => g.id !== 'start').map((grade) => {
            const r = (grade.ringValue / 5) * maxR;
            const labelY = cy - r * yScale + 11;
            const isFocused = grade.id === targetGradeId;
            return (
              <g key={`ring-lbl-${grade.id}`} className="pointer-events-none select-none">
                <text
                  x={cx + 6}
                  y={labelY}
                  style={{ paintOrder: 'stroke' }}
                  className={`stroke-white dark:stroke-[#0F171B] stroke-[3.5px] text-[9.5px] font-medium ${
                    isFocused
                      ? 'fill-amber-700 dark:fill-amber-400 font-semibold'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {grade.ringTitle}
                  <tspan className="font-mono"> · {grade.shortSalaryLabel}</tspan>
                </text>
              </g>
            );
          })}

          {/* Floor Shadow of Current Effective Profile (creates true 2.5D hover depth) */}
          {isVolumetric && (
            <polygon
              points={effectiveShadowPoly}
              className="fill-blue-950/12 dark:fill-black/35 pointer-events-none"
            />
          )}

          {/* Layer 1: Projected Post-Track Profile */}
          {showProjected && (
            <polygon
              points={projectedPoly}
              fill="url(#atlasProjFill)"
              className="stroke-violet-600 dark:stroke-violet-400 transition-all duration-200 pointer-events-none"
              strokeWidth={1.7}
              strokeDasharray="6 3"
            />
          )}

          {/* Layer 2: Selected Target Grade Benchmark Contour */}
          {showGradeOverlay && (
            <polygon
              points={targetPoly}
              fill="none"
              className="stroke-amber-600/85 dark:stroke-amber-400/85 transition-all duration-200 pointer-events-none"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
          )}

          {/* Layer 3: Elevated Primary Current Level Polygon */}
          <polygon
            points={effectiveElevatedPoly}
            fill="url(#atlasBlueFill)"
            filter={isVolumetric ? 'url(#atlasPolyGlow)' : undefined}
            className="stroke-blue-700 dark:stroke-blue-400 transition-all duration-200 pointer-events-none"
            strokeWidth={2.2}
          />

          {/* Layer 4: Live What-If Simulator Polygon */}
          {simulatorActive && (
            <polygon
              points={simulatedPoly}
              fill="url(#atlasSimFill)"
              className="stroke-emerald-600 dark:stroke-emerald-400 transition-all duration-150 pointer-events-none"
              strokeWidth={2}
            />
          )}

          {/* Vertical 2.5D Pin Stems & Interactive Vertex Nodes */}
          {competencies.map((comp, idx) => {
            const floorPt = getAxisPoint(idx, comp.effectiveLevel, 0);
            const elevatedPt = getAxisPoint(
              idx,
              comp.effectiveLevel,
              liftY + (activeSkillId === comp.id && isVolumetric ? 3 : 0)
            );
            const projPt = getAxisPoint(idx, comp.projectedTrackLevel, liftY * 0.45);
            const simPt = getAxisPoint(
              idx,
              simulatedScores[comp.id] ?? comp.effectiveLevel,
              liftY * 1.15
            );
            const labelPt = getAxisPoint(idx, isVolumetric ? 5.75 : 5.7, 0);

            const isSelected = selection.kind === 'skill' && selection.id === comp.id;
            const isHovered = hoveredSkillId === comp.id;
            const isActive = isSelected || isHovered;
            const meetsTarget = comp.effectiveLevel + 0.05 >= targetGrade.targets[comp.id];

            const angle = getAxisAngle(idx);
            const cos = Math.cos(angle);
            const textAnchor =
              Math.abs(cos) < 0.18 ? 'middle' : cos > 0 ? 'start' : 'end';
            const dy = idx === 0 ? -12 : idx === 4 ? 16 : 3;

            return (
              <g
                key={`axis-node-${comp.id}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredSkillId(comp.id)}
                onMouseLeave={() => setHoveredSkillId(null)}
                onClick={() => onSelect({ kind: 'skill', id: comp.id })}
              >
                {/* 2.5D vertical altitude stem from map floor to elevated pin */}
                {isVolumetric && comp.effectiveLevel > 0.1 && (
                  <line
                    x1={floorPt.x}
                    y1={floorPt.y}
                    x2={elevatedPt.x}
                    y2={elevatedPt.y}
                    className="stroke-blue-600/40 dark:stroke-blue-400/45"
                    strokeWidth={1.1}
                  />
                )}

                {/* Projected post-track vertex dot */}
                {showProjected && (
                  <circle
                    cx={projPt.x}
                    cy={projPt.y}
                    r={isActive ? 4.2 : 2.9}
                    className="fill-white dark:fill-[#0F171B] stroke-violet-600 dark:stroke-violet-400"
                    strokeWidth={1.6}
                  />
                )}

                {/* Simulator live vertex dot */}
                {simulatorActive && (
                  <circle
                    cx={simPt.x}
                    cy={simPt.y}
                    r={isActive ? 4.8 : 3.5}
                    className="fill-emerald-600 dark:fill-emerald-400 stroke-white dark:stroke-[#0F171B]"
                    strokeWidth={1.5}
                  />
                )}

                {/* Outer selection reticle ring */}
                {isActive && (
                  <circle
                    cx={elevatedPt.x}
                    cy={elevatedPt.y}
                    r={8.5}
                    className="fill-blue-600/12 dark:fill-blue-400/15 stroke-blue-600/50 dark:stroke-blue-400/50"
                    strokeWidth={1}
                  />
                )}

                {/* Primary current-level elevated vertex node */}
                <circle
                  cx={elevatedPt.x}
                  cy={elevatedPt.y}
                  r={isActive ? 5.2 : 3.8}
                  className={
                    isActive
                      ? 'fill-blue-700 dark:fill-blue-400 stroke-white dark:stroke-[#0F171B]'
                      : 'fill-blue-600 dark:fill-blue-500 stroke-white dark:stroke-[#0F171B]'
                  }
                  strokeWidth={1.7}
                />

                {/* Axis title & current -> projected score readout */}
                <text
                  x={labelPt.x}
                  y={labelPt.y + dy}
                  textAnchor={textAnchor}
                  className={`text-[11.5px] select-none transition-colors ${
                    isActive
                      ? 'fill-blue-700 dark:fill-blue-400 font-semibold'
                      : 'fill-slate-800 dark:fill-slate-200 font-medium'
                  }`}
                >
                  {comp.shortLabel}
                </text>

                <text
                  x={labelPt.x}
                  y={labelPt.y + dy + 13}
                  textAnchor={textAnchor}
                  className="font-mono text-[10px] select-none"
                >
                  <tspan
                    className={
                      meetsTarget
                        ? 'fill-emerald-700 dark:fill-emerald-400 font-semibold'
                        : 'fill-slate-600 dark:fill-slate-300 font-medium'
                    }
                  >
                    {comp.effectiveLevel.toFixed(1)}
                  </tspan>
                  {showProjected && (
                    <tspan className="fill-violet-600 dark:fill-violet-400">
                      {` → ${comp.projectedTrackLevel.toFixed(1)}`}
                    </tspan>
                  )}
                </text>
              </g>
            );
          })}

          {/* 2 Outer Market Boost Satellites (SDC & STA, Python / Tcl) */}
          {satellites.map((sat) => {
            const isSelected =
              selection.kind === 'boost' && selection.id === sat.status.pack.id;
            const isHovered = hoveredBoostId === sat.status.pack.id;
            const isActive = isSelected || isHovered;
            const boxW = 134;
            const boxH = 44;
            const boxX = sat.x - boxW / 2;
            const boxY = sat.y - boxH / 2;

            return (
              <g
                key={`sat-${sat.status.pack.id}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredBoostId(sat.status.pack.id)}
                onMouseLeave={() => setHoveredBoostId(null)}
                onClick={() => onSelect({ kind: 'boost', id: sat.status.pack.id })}
              >
                {/* Dashed technical tether line to map perimeter */}
                <line
                  x1={sat.isLeft ? boxX + boxW : boxX}
                  y1={sat.y}
                  x2={sat.isLeft ? cx - maxR * 0.62 : cx + maxR * 0.62}
                  y2={cy + maxR * yScale * 0.68}
                  className={
                    isActive
                      ? 'stroke-blue-500 dark:stroke-blue-400'
                      : 'stroke-slate-300 dark:stroke-slate-700'
                  }
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />

                {/* Satellite card surface */}
                <rect
                  x={boxX}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  rx={9}
                  filter={isVolumetric ? 'url(#atlasDropShadow)' : undefined}
                  className={`transition-colors ${
                    isSelected
                      ? 'fill-blue-50 dark:fill-blue-950/60 stroke-blue-600 dark:stroke-blue-400'
                      : sat.status.isFullyAdded
                        ? 'fill-emerald-50/75 dark:fill-emerald-950/35 stroke-emerald-400/80 dark:stroke-emerald-700'
                        : 'fill-white dark:fill-[#0F171B] stroke-slate-300 dark:stroke-slate-700'
                  }`}
                  strokeWidth={isActive ? 1.6 : 1.1}
                />

                <text
                  x={boxX + 10}
                  y={boxY + 17}
                  className="text-[10.5px] font-semibold fill-slate-900 dark:fill-white select-none"
                >
                  {sat.status.pack.shortLabel}
                </text>
                <text
                  x={boxX + 10}
                  y={boxY + 32}
                  className={`font-mono text-[9.5px] select-none ${
                    sat.status.isFullyAdded
                      ? 'fill-emerald-700 dark:fill-emerald-400'
                      : 'fill-amber-700 dark:fill-amber-400'
                  }`}
                >
                  {sat.status.isFullyAdded
                    ? `В плане: ${sat.status.completedCount}/${sat.status.totalCount}`
                    : `+${sat.status.missingBlueprints.length} задачи (усиление)`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Clean Legend & Market Data Attribution Footer */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-blue-700 dark:bg-blue-400 inline-block" />
              Сейчас
            </span>
            {showProjected && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-violet-600 dark:border-violet-400 inline-block" />
                После трека
              </span>
            )}
            {showGradeOverlay && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-600 dark:border-amber-400 inline-block" />
                Порог {targetGrade.shortLabel}
              </span>
            )}
            {simulatorActive && (
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                <span className="w-3 h-0.5 bg-emerald-600 dark:bg-emerald-400 inline-block" />
                Симулятор
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-400 dark:text-slate-500">
            <Sparkles className="w-3 h-3" />
            Вилки: МСК/СПб net (YADRO / Syntacore, Хабр Карьера, hh.ru 2025–2026)
          </span>
        </div>
      </div>
    </div>
  );
};
