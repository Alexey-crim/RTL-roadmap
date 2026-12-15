import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CustomTaskFormValues,
  Difficulty,
  MAX_CUSTOM_NOTE_LENGTH,
  MAX_CUSTOM_TITLE_LENGTH,
  MAX_CUSTOM_URL_LENGTH,
  MAX_TASK_MINUTES,
  MIN_TASK_MINUTES,
  ROADMAP_BRANCHES,
  ROADMAP_SECTIONS,
  ROADMAP_STAGES,
  TrackBranch,
} from '../types/roadmap';

interface CustomTaskModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialValues: CustomTaskFormValues;
  saving: boolean;
  onClose: () => void;
  onSubmit: (values: CustomTaskFormValues) => Promise<void>;
}

const DIFFICULTIES: Difficulty[] = ['Easy', 'Medium', 'Hard', 'Expert', 'Практика'];

export const CustomTaskModal: React.FC<CustomTaskModalProps> = ({
  open,
  mode,
  initialValues,
  saving,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState(initialValues.title);
  const [branch, setBranch] = useState<TrackBranch>(initialValues.branch);
  const [minutes, setMinutes] = useState<number>(initialValues.minutes);
  const [isoDate, setIsoDate] = useState(initialValues.isoDate);
  const [stage, setStage] = useState(initialValues.stage);
  const [section, setSection] = useState(initialValues.section);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialValues.difficulty);
  const [roadmapNote, setRoadmapNote] = useState(initialValues.roadmapNote);
  const [materialUrl, setMaterialUrl] = useState(initialValues.materialUrl);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTitle(initialValues.title);
      setBranch(initialValues.branch);
      setMinutes(initialValues.minutes);
      setIsoDate(initialValues.isoDate);
      setStage(initialValues.stage);
      setSection(initialValues.section);
      setDifficulty(initialValues.difficulty);
      setRoadmapNote(initialValues.roadmapNote);
      setMaterialUrl(initialValues.materialUrl);
      setErrorMsg(null);
    }
  }, [open, initialValues]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Введите название задачи.');
      return;
    }
    if (cleanTitle.length > MAX_CUSTOM_TITLE_LENGTH) {
      setErrorMsg(`Название не должно превышать ${MAX_CUSTOM_TITLE_LENGTH} символов.`);
      return;
    }
    const cleanMinutes = Math.round(Number(minutes));
    if (!Number.isFinite(cleanMinutes) || cleanMinutes < MIN_TASK_MINUTES || cleanMinutes > MAX_TASK_MINUTES) {
      setErrorMsg(`Длительность должна быть от ${MIN_TASK_MINUTES} до ${MAX_TASK_MINUTES} минут.`);
      return;
    }
    const cleanDate = isoDate.trim();
    if (cleanDate && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      setErrorMsg('Укажите корректную дату дедлайна.');
      return;
    }
    const cleanUrl = materialUrl.trim();
    if (cleanUrl && !/^https?:\/\/.+/i.test(cleanUrl)) {
      setErrorMsg('Ссылка должна начинаться с http:// или https://');
      return;
    }

    setErrorMsg(null);
    await onSubmit({
      title: cleanTitle,
      branch,
      minutes: cleanMinutes,
      isoDate: cleanDate,
      stage,
      section,
      difficulty,
      roadmapNote: roadmapNote.trim().slice(0, MAX_CUSTOM_NOTE_LENGTH),
      materialUrl: cleanUrl.slice(0, MAX_CUSTOM_URL_LENGTH),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? 'Новая учебная задача' : 'Редактировать задачу'}
        className="relative z-10 w-full max-w-lg bg-[#FAFDFD] dark:bg-[#0F171B] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold">
            {mode === 'create' ? 'Добавить свою задачу' : 'Редактировать задачу'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="custom-task-title" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Название задачи *
            </label>
            <input
              id="custom-task-title"
              type="text"
              required
              maxLength={MAX_CUSTOM_TITLE_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: [LAB] Тестбенч Skid Buffer на Verilator + GTKWave"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="custom-task-date" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Дедлайн (дата)
              </label>
              <input
                id="custom-task-date"
                type="date"
                value={isoDate}
                onChange={(e) => setIsoDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="custom-task-min" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Оценка времени (мин)
              </label>
              <input
                id="custom-task-min"
                type="number"
                min={MIN_TASK_MINUTES}
                max={MAX_TASK_MINUTES}
                step={5}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="custom-task-stage" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Этап
              </label>
              <select
                id="custom-task-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ROADMAP_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="custom-task-section" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Раздел
              </label>
              <select
                id="custom-task-section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ROADMAP_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="custom-task-branch" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Ветка
              </label>
              <select
                id="custom-task-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value as TrackBranch)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {ROADMAP_BRANCHES.map((br) => (
                  <option key={br} value={br}>
                    {br}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="custom-task-diff" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Сложность
              </label>
              <select
                id="custom-task-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-task-note" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Краткий ориентир / цель
            </label>
            <textarea
              id="custom-task-note"
              rows={2}
              maxLength={MAX_CUSTOM_NOTE_LENGTH}
              value={roadmapNote}
              onChange={(e) => setRoadmapNote(e.target.value)}
              placeholder="Что именно проверить или реализовать..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-task-url" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Ссылка на материал (необязательно)
            </label>
            <input
              id="custom-task-url"
              type="url"
              maxLength={MAX_CUSTOM_URL_LENGTH}
              value={materialUrl}
              onChange={(e) => setMaterialUrl(e.target.value)}
              placeholder="https://asicpoint.com/..."
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? 'Сохраняем...' : mode === 'create' ? 'Создать задачу' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
