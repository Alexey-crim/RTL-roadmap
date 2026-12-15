import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  ChevronRight,
  Eye,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  DrillCategory,
  DrillConfidence,
  DrillProgressMap,
  INTERVIEW_DRILL_QUESTIONS,
} from '../lib/interviewDrill';

interface InterviewDrillModalProps {
  open: boolean;
  todayIso: string;
  progress: DrillProgressMap;
  initialCategory?: 'Все' | DrillCategory;
  onChangeProgress: (next: DrillProgressMap) => void;
  onClose: () => void;
}

const CATEGORIES: ('Все' | DrillCategory)[] = [
  'Все',
  'Тайминги & STA',
  'CDC & FIFO',
  'FSM & Конвейеры',
  'AMBA AXI / APB',
  'SystemVerilog & SVA',
  'RISC-V & Embedded C',
];

function priorityWeight(conf?: DrillConfidence): number {
  if (conf === 'forgot') return 0;
  if (!conf) return 1;
  if (conf === 'shaky') return 2;
  return 3;
}

export const InterviewDrillModal: React.FC<InterviewDrillModalProps> = ({
  open,
  todayIso,
  progress,
  initialCategory = 'Все',
  onChangeProgress,
  onClose,
}) => {
  const [category, setCategory] = useState<'Все' | DrillCategory>(initialCategory);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (open) {
      setCategory(initialCategory);
      setCurrentId(null);
      setRevealed(false);
    }
  }, [open, initialCategory]);

  const deck = useMemo(() => {
    const filtered =
      category === 'Все'
        ? INTERVIEW_DRILL_QUESTIONS
        : INTERVIEW_DRILL_QUESTIONS.filter((q) => q.category === category);

    return [...filtered].sort((a, b) => {
      const pa = priorityWeight(progress[a.id]?.confidence);
      const pb = priorityWeight(progress[b.id]?.confidence);
      if (pa !== pb) return pa - pb;
      return (progress[a.id]?.attempts ?? 0) - (progress[b.id]?.attempts ?? 0);
    });
  }, [category, progress]);

  const currentQuestion = useMemo(() => {
    if (deck.length === 0) return null;
    if (currentId) {
      const found = deck.find((q) => q.id === currentId);
      if (found) return found;
    }
    return deck[0];
  }, [deck, currentId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.code === 'Space' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, revealed, onClose]);

  if (!open || !currentQuestion) return null;

  const knownCount = INTERVIEW_DRILL_QUESTIONS.filter(
    (q) => progress[q.id]?.confidence === 'known'
  ).length;
  const shakyCount = INTERVIEW_DRILL_QUESTIONS.filter(
    (q) => progress[q.id]?.confidence === 'shaky' || progress[q.id]?.confidence === 'forgot'
  ).length;

  const handleGrade = (confidence: DrillConfidence) => {
    const prev = progress[currentQuestion.id];
    const nextProgress: DrillProgressMap = {
      ...progress,
      [currentQuestion.id]: {
        confidence,
        attempts: (prev?.attempts ?? 0) + 1,
        lastReviewedIso: todayIso,
      },
    };
    onChangeProgress(nextProgress);

    // Pick next highest-priority question that isn't the current one
    const candidates = deck.filter((q) => q.id !== currentQuestion.id);
    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        const pa = priorityWeight(nextProgress[a.id]?.confidence);
        const pb = priorityWeight(nextProgress[b.id]?.confidence);
        if (pa !== pb) return pa - pb;
        return (nextProgress[a.id]?.attempts ?? 0) - (nextProgress[b.id]?.attempts ?? 0);
      });
      setCurrentId(candidates[0].id);
    }
    setRevealed(false);
  };

  const handleSkipNext = () => {
    const idx = deck.findIndex((q) => q.id === currentQuestion.id);
    const next = deck[(idx + 1) % deck.length];
    if (next) setCurrentId(next.id);
    setRevealed(false);
  };

  const currentStatus = progress[currentQuestion.id]?.confidence;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Блиц-тренажёр собеседования YADRO / Syntacore"
        className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-[#FAFDFD] dark:bg-[#0F171B] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Brain className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Блиц-тренажёр собеса YADRO / Syntacore
              </h2>
              <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Уверенно: {knownCount}/{INTERVIEW_DRILL_QUESTIONS.length} · На дожим: {shakyCount} · Слабые темы идут первыми
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть тренажёр"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category filter bar */}
        <div className="px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setCurrentId(null);
                setRevealed(false);
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Card Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
          <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>
              {currentQuestion.category} · Уровень: {currentQuestion.difficulty}
              {currentStatus === 'known'
                ? ' · Отмечали: уверенно'
                : currentStatus === 'shaky'
                  ? ' · Отмечали: плавал'
                  : currentStatus === 'forgot'
                    ? ' · Отмечали: не знал'
                    : ' · Новый вопрос'}
            </span>
            <button
              type="button"
              onClick={handleSkipNext}
              className="inline-flex items-center gap-1 font-sans text-xs text-slate-500 hover:text-blue-700 dark:hover:text-blue-400"
            >
              Следующий
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <h3 className="text-lg font-bold leading-snug text-slate-900 dark:text-white">
            {currentQuestion.question}
          </h3>

          {!revealed ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Проговорите ответ вслух за 60 секунд, как на техническом интервью, и только потом открывайте эталон.
              </p>
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                Показать инженерный ответ (Space)
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                  Инженерный ответ
                </p>
                <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {currentQuestion.shortAnswer}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Что ждёт интервьюер YADRO
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentQuestion.whatYadroExpects}
                  </p>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                  <p className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Частая ловушка
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentQuestion.trapWarning}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Honest Self-Grading Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onChangeProgress({});
              setRevealed(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Сбросить прогресс
          </button>

          {revealed ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleGrade('forgot')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                Не знал (повторить)
              </button>
              <button
                type="button"
                onClick={() => handleGrade('shaky')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900 hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                Плавал в деталях
              </button>
              <button
                type="button"
                onClick={() => handleGrade('known')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700"
              >
                <Check className="w-3.5 h-3.5" />
                Ответил уверенно
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">
              Оцените себя честно после открытия ответа
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
