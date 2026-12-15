import React, { useEffect, useMemo, useState } from 'react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import {
  COMPETENCY_IDS,
  CompetencyId,
  DEFAULT_SKILL_RATINGS,
  LEVEL_RUBRIC,
  MergedRoadmapTask,
  SkillRatingsMap,
  TrackPreference,
} from '../types/roadmap';
import {
  COMPETENCY_DEFINITIONS,
  computeEngineeringLevelProfile,
  getCompetencyLabelForTrack,
} from '../lib/levelAnalytics';
import { CompetencyRadarChart } from './CompetencyRadarChart';

interface CalibrationModalProps {
  open: boolean;
  initialRatings: SkillRatingsMap;
  visibleTasks: MergedRoadmapTask[];
  selectedTrack: TrackPreference;
  todayIso: string;
  saving: boolean;
  onClose: () => void;
  onSaveCalibration: (ratings: SkillRatingsMap) => Promise<void> | void;
}

export const CalibrationModal: React.FC<CalibrationModalProps> = ({
  open,
  initialRatings,
  visibleTasks,
  selectedTrack,
  todayIso,
  saving,
  onClose,
  onSaveCalibration,
}) => {
  const [draft, setDraft] = useState<SkillRatingsMap>(initialRatings);
  const [focusedSkillId, setFocusedSkillId] = useState<CompetencyId>('digital_timing');

  useEffect(() => {
    if (open) {
      setDraft({ ...initialRatings });
      setFocusedSkillId('digital_timing');
    }
  }, [open, initialRatings]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const previewProfile = useMemo(
    () => computeEngineeringLevelProfile(visibleTasks, draft, selectedTrack, todayIso),
    [visibleTasks, draft, selectedTrack, todayIso]
  );

  if (!open) return null;

  const setPreset = (mode: 'zero' | 'beginner' | 'working') => {
    if (mode === 'zero') {
      setDraft({ ...DEFAULT_SKILL_RATINGS });
      return;
    }
    if (mode === 'beginner') {
      setDraft({
        digital_timing: 2,
        rtl_fsm_cdc: 1,
        amba_buses: 0,
        verification_sva: 1,
        debug_bugs: 1,
        specialization: 0,
        embedded_c: 2,
        project_interview: 1,
      });
      return;
    }
    setDraft({
      digital_timing: 3,
      rtl_fsm_cdc: 2,
      amba_buses: 1,
      verification_sva: 2,
      debug_bugs: 2,
      specialization: 1,
      embedded_c: 3,
      project_interview: 2,
    });
  };

  const focusedRating = draft[focusedSkillId] ?? 0;
  const activeRubric = LEVEL_RUBRIC[focusedRating] ?? LEVEL_RUBRIC[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Быстрая калибровка стартового уровня RTL"
    >
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-[#FAFDFD] dark:bg-[#0F171B] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Быстрая калибровка уровня RTL (шкала 0–5)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Оцените текущий опыт по 8 направлениям — дальше задачи программы будут автоматически поднимать балл
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно калибровки"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {/* Left: 8 Competencies Rating Controls */}
          <div className="lg:col-span-7 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Быстрый шаблон старта:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreset('zero')}
                  className="px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  С нуля (0)
                </button>
                <button
                  type="button"
                  onClick={() => setPreset('beginner')}
                  className="px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Есть база вуза (1–2)
                </button>
                <button
                  type="button"
                  onClick={() => setPreset('working')}
                  className="px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Уверенный старт (2–3)
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {COMPETENCY_DEFINITIONS.map((def) => {
                const labelInfo = getCompetencyLabelForTrack(def, selectedTrack);
                const val = draft[def.id] ?? 0;
                const isFocused = focusedSkillId === def.id;

                return (
                  <div
                    key={def.id}
                    onMouseEnter={() => setFocusedSkillId(def.id)}
                    onClick={() => setFocusedSkillId(def.id)}
                    className={`py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors rounded-md ${
                      isFocused ? 'bg-slate-50/90 dark:bg-slate-900/50 -mx-2 px-2' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {labelInfo.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {labelInfo.description}
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg shrink-0 self-start sm:self-center">
                      {[0, 1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            setFocusedSkillId(def.id);
                            setDraft((prev) => ({ ...prev, [def.id]: lvl }));
                          }}
                          className={`w-8 h-8 rounded-md font-mono tabular-nums text-xs font-semibold transition-colors ${
                            val === lvl
                              ? 'bg-blue-700 text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Live Radar Preview & Rubric Guide */}
          <div className="lg:col-span-5 p-6 bg-slate-50/50 dark:bg-[#0D1420] flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Стартовый профиль
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-blue-700 dark:text-blue-400">
                  {previewProfile.overallLevel.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-slate-400">/ 5.0</span>
                </span>
              </div>

              <CompetencyRadarChart
                competencies={previewProfile.competencies}
                selectedSkillId={focusedSkillId}
                onSelectSkill={setFocusedSkillId}
                compact
              />

              {/* Active level rubric description */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Критерий оценки: {activeRubric.shortLabel}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeRubric.description}
                </p>
              </div>
            </div>

            {/* Compact full scale cheat sheet */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Шкала уровней (0–5)
              </p>
              <div className="space-y-1">
                {LEVEL_RUBRIC.map((item) => (
                  <div
                    key={item.level}
                    className={`flex items-baseline gap-2 text-[11px] ${
                      item.level === focusedRating
                        ? 'text-blue-700 dark:text-blue-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span className="font-mono tabular-nums shrink-0">{item.level}</span>
                    <span className="truncate">{item.shortLabel.replace(/^\d\s·\s/, '')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-[#FAFDFD] dark:bg-[#0F171B]">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Оценено компетенций: {COMPETENCY_IDS.filter((id) => draft[id] > 0).length} / 8
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSaveCalibration(draft)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Сохраняем...' : 'Сохранить стартовый уровень'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
