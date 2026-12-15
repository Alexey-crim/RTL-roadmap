import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Brain,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Newspaper,
  Plus,
  RefreshCw,
  ShieldAlert,
  Timer,
  Trash2,
} from 'lucide-react';
import { ActiveView, MergedRoadmapTask } from '../types/roadmap';
import { EngineeringLevelProfile } from '../lib/levelAnalytics';
import { BoostPackStatus, MarketBoostPackId } from '../lib/careerGrades';
import { formatIsoDateRu } from '../lib/csvParser';
import {
  APPLICATION_STAGE_META,
  ApplicationStage,
  BASELINE_MARKET_NEWS,
  CareerTrackingStore,
  computeHonestReadinessAudit,
  ENTRY_PATH_REALITY,
  JobApplicationItem,
  LiveMarketNewsPayload,
  MarketNewsTopic,
  MockInterviewEntry,
  MockInterviewOutcome,
  PORTFOLIO_CHECKLIST_ITEMS,
  RUSSIAN_RTL_EMPLOYERS,
} from '../lib/marketIntel';

interface MarketAndTrackingViewProps {
  visibleTasks: MergedRoadmapTask[];
  allTasks: MergedRoadmapTask[];
  levelProfile: EngineeringLevelProfile;
  boostStatuses: BoostPackStatus[];
  tracking: CareerTrackingStore;
  todayIso: string;
  addingBoostId: MarketBoostPackId | null;
  onUpdateTracking: (next: CareerTrackingStore) => void;
  onAddBoostPack: (packId: MarketBoostPackId) => void;
  onNavigateView: (view: ActiveView) => void;
  onOpenInterviewDrill: () => void;
}

const TOPIC_OPTIONS: { id: MarketNewsTopic; label: string }[] = [
  { id: 'all', label: 'Все темы' },
  { id: 'yadro_riscv', label: 'YADRO / RISC-V' },
  { id: 'hiring_salaries', label: 'Найм и стажировки' },
  { id: 'eda_tools', label: 'EDA и FPGA' },
];

const QUICK_EMPLOYER_PRESETS: { company: string; role: string; salaryTarget: string }[] = [
  { company: 'YADRO (Импульс)', role: 'Стажёр RTL Design', salaryTarget: '80–95к ₽' },
  { company: 'Syntacore', role: 'Junior CPU RTL / DV', salaryTarget: '120–155к ₽' },
  { company: 'Школа синтеза', role: 'Участник трека FPGA/SV', salaryTarget: 'Обучение → штат' },
  { company: 'АО «ПК Элвис»', role: 'Junior RTL / SoC', salaryTarget: '105–140к ₽' },
];

const MOCK_OUTCOME_META: Record<
  MockInterviewOutcome,
  { label: string; colorClass: string }
> = {
  clean: { label: 'Решил чисто', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  hints: { label: 'С подсказками', colorClass: 'text-amber-700 dark:text-amber-400' },
  failed: { label: 'Срезался / не уложился', colorClass: 'text-red-700 dark:text-red-400' },
};

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function formatLiveTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'только что';
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export const MarketAndTrackingView: React.FC<MarketAndTrackingViewProps> = ({
  visibleTasks,
  allTasks,
  levelProfile,
  boostStatuses,
  tracking,
  todayIso,
  addingBoostId,
  onUpdateTracking,
  onAddBoostPack,
  onNavigateView,
  onOpenInterviewDrill,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<'audit' | 'news' | 'tracker'>('audit');
  const [newsTopic, setNewsTopic] = useState<MarketNewsTopic>('all');
  const [liveNews, setLiveNews] = useState<LiveMarketNewsPayload | null>(null);
  const [fetchingLive, setFetchingLive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const [marketTableTab, setMarketTableTab] = useState<'employers' | 'paths'>('employers');
  const [trackerTab, setTrackerTab] = useState<'applications' | 'mocks' | 'portfolio'>(
    'applications'
  );

  // Application form state
  const [appCompany, setAppCompany] = useState('');
  const [appRole, setAppRole] = useState('Junior RTL / Стажёр');
  const [appStage, setAppStage] = useState<ApplicationStage>('planned');
  const [appSalary, setAppSalary] = useState('110–150к ₽');
  const [appNote, setAppNote] = useState('');

  // Mock interview form state
  const [mockTopic, setMockTopic] = useState('');
  const [mockDuration, setMockDuration] = useState(45);
  const [mockOutcome, setMockOutcome] = useState<MockInterviewOutcome>('hints');
  const [mockWeakSpots, setMockWeakSpots] = useState('');

  const audit = useMemo(
    () =>
      computeHonestReadinessAudit(
        visibleTasks,
        allTasks,
        levelProfile,
        boostStatuses,
        tracking,
        todayIso
      ),
    [visibleTasks, allTasks, levelProfile, boostStatuses, tracking, todayIso]
  );

  const filteredBaselineNews = useMemo(() => {
    if (newsTopic === 'all') return BASELINE_MARKET_NEWS;
    return BASELINE_MARKET_NEWS.filter((item) => item.topic === newsTopic);
  }, [newsTopic]);

  const missingBoostPacks = useMemo(
    () => boostStatuses.filter((b) => !b.isFullyAdded),
    [boostStatuses]
  );

  const handleFetchLiveNews = async (forceRefresh: boolean) => {
    setFetchingLive(true);
    setLiveError(null);
    try {
      const response = await fetch('/api/market-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: newsTopic, forceRefresh }),
      });

      const data = (await response.json()) as LiveMarketNewsPayload & { error?: string };
      if (!response.ok) {
        setLiveError(
          data?.error || 'Не удалось обновить новости из сети. Показывается базовая сводка.'
        );
        return;
      }
      setLiveNews(data);
    } catch {
      setLiveError(
        'Сервер новостей временно недоступен. Ниже отображается проверенная базовая сводка 2025–2026.'
      );
    } finally {
      setFetchingLive(false);
    }
  };

  // Career Tracker mutations
  const handleAddApplication = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCompany = appCompany.trim();
    if (!cleanCompany) return;

    const item: JobApplicationItem = {
      id: makeLocalId('app'),
      company: cleanCompany,
      role: appRole.trim() || 'Junior RTL',
      stage: appStage,
      dateIso: todayIso,
      salaryTarget: appSalary.trim() || '—',
      postMortemNote: appNote.trim(),
    };

    onUpdateTracking({
      ...tracking,
      applications: [item, ...tracking.applications],
    });
    setAppCompany('');
    setAppNote('');
  };

  const handleQuickAddPreset = (preset: {
    company: string;
    role: string;
    salaryTarget: string;
  }) => {
    const item: JobApplicationItem = {
      id: makeLocalId('app'),
      company: preset.company,
      role: preset.role,
      stage: 'planned',
      dateIso: todayIso,
      salaryTarget: preset.salaryTarget,
      postMortemNote: '',
    };
    onUpdateTracking({
      ...tracking,
      applications: [item, ...tracking.applications],
    });
  };

  const handleChangeApplicationStage = (id: string, stage: ApplicationStage) => {
    onUpdateTracking({
      ...tracking,
      applications: tracking.applications.map((a) => (a.id === id ? { ...a, stage } : a)),
    });
  };

  const handleUpdateApplicationNote = (id: string, postMortemNote: string) => {
    onUpdateTracking({
      ...tracking,
      applications: tracking.applications.map((a) =>
        a.id === id ? { ...a, postMortemNote } : a
      ),
    });
  };

  const handleDeleteApplication = (id: string) => {
    onUpdateTracking({
      ...tracking,
      applications: tracking.applications.filter((a) => a.id !== id),
    });
  };

  const handleAddMockInterview = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = mockTopic.trim();
    if (!cleanTopic) return;

    const entry: MockInterviewEntry = {
      id: makeLocalId('mock'),
      dateIso: todayIso,
      topic: cleanTopic,
      durationMin: Math.max(10, Math.min(240, Number(mockDuration) || 45)),
      outcome: mockOutcome,
      weakSpots: mockWeakSpots.trim(),
    };

    onUpdateTracking({
      ...tracking,
      mockInterviews: [entry, ...tracking.mockInterviews],
    });
    setMockTopic('');
    setMockWeakSpots('');
  };

  const handleDeleteMock = (id: string) => {
    onUpdateTracking({
      ...tracking,
      mockInterviews: tracking.mockInterviews.filter((m) => m.id !== id),
    });
  };

  const handleTogglePortfolioItem = (id: string) => {
    onUpdateTracking({
      ...tracking,
      portfolioChecks: {
        ...tracking.portfolioChecks,
        [id]: !tracking.portfolioChecks[id],
      },
    });
  };

  return (
    <div className="space-y-8">
      {/* Harmonized Header + 4-Metric Strip + 3 Focused Workspace Tabs */}
      <section className="surface-card overflow-hidden">
        <div className="h-[2px] w-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] opacity-85" />
        <div className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 min-w-0">
            <p className="font-mono text-[11.5px] text-slate-500 dark:text-slate-400">
              Рынок микроэлектроники РФ (2025–2026) · Реальные требования и трекер найма
            </p>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 dark:text-white text-balance">
              Рынок RTL, честный аудит и найм
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Разделяем подтверждённую практику (приёмка 4/4, Hard/Expert, портфолио и моки) от «галочек» и самооценки.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <div className="text-left lg:text-right">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Индекс дисциплины
              </p>
              <div className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-white leading-none mt-0.5">
                {audit.overallHonestScore}
                <span className="text-base font-normal text-slate-400"> / 100</span>
              </div>
            </div>

            <button
              type="button"
              disabled={fetchingLive}
              onClick={() => {
                setWorkspaceTab('news');
                void handleFetchLiveNews(true);
              }}
              className="h-10 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] shadow-[0_2px_10px_rgba(13,148,136,0.24)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${fetchingLive ? 'animate-spin' : ''}`} />
              {fetchingLive ? 'Ищем в сети...' : 'Свежие новости'}
            </button>
          </div>
        </div>

        {/* 4-cell flat KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] bg-slate-50/45 dark:bg-[#0B1419]/60 divide-y lg:divide-y-0 divide-x divide-slate-200/75 dark:divide-[#99F6E4]/[0.07]">
          <div className="p-5 sm:px-6 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Приёмка 4/4</p>
            <p
              className={`font-mono tabular-nums text-lg font-bold ${
                audit.completedTasks >= 5 && audit.verificationIntegrityPercent < 55
                  ? 'text-red-700 dark:text-red-400'
                  : audit.verificationIntegrityPercent >= 75
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-white'
              }`}
            >
              {audit.verificationIntegrityPercent}%{' '}
              <span className="text-xs font-normal text-slate-400">
                ({audit.verified4of4Count}/{audit.completedTasks})
              </span>
            </p>
          </div>

          <div className="p-5 sm:px-6 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Hard / Expert</p>
            <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
              {audit.hardExpertDone}{' '}
              <span className="text-xs font-normal text-slate-400">/ {audit.hardExpertTotal}</span>
            </p>
          </div>

          <div className="p-5 sm:px-6 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Реальный ритм</p>
            <p className="font-mono tabular-nums text-lg font-bold text-blue-700 dark:text-blue-400">
              {audit.actualTasksPerWeek}{' '}
              <span className="text-xs font-normal text-slate-400">зад/нед</span>
            </p>
          </div>

          <div className="p-5 sm:px-6 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Портфолио и моки</p>
            <p className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
              {audit.portfolioDoneCount}/{audit.portfolioTotalCount}{' '}
              <span className="text-xs font-sans font-normal text-slate-400">
                GitHub · {audit.mockCount} мок.
              </span>
            </p>
          </div>
        </div>

        {/* Clean 3-Tab Workspace Switcher */}
        <div className="px-6 sm:px-8 py-3.5 border-t border-slate-200/75 dark:border-[#99F6E4]/[0.07] bg-slate-50/35 dark:bg-[#0B1419]/45 flex flex-wrap items-center justify-between gap-3">
          <div className="segmented-rail overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setWorkspaceTab('audit')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                workspaceTab === 'audit'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Аудит и шансы
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab('news')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                workspaceTab === 'news'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              Новости и компании РФ
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceTab('tracker')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                workspaceTab === 'tracker'
                  ? 'segmented-item-active'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Трекер найма и моков
              {(tracking.applications.length > 0 || tracking.mockInterviews.length > 0) && (
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  · {tracking.applications.length + tracking.mockInterviews.length}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenInterviewDrill}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            <Brain className="w-3.5 h-3.5" />
            Блиц-тренажёр (24 вопроса)
          </button>
        </div>
      </section>

      {/* TAB 1: Honest Readiness Audit Split: Real Hiring Odds (6 cols) + Brutally Honest Flags (6 cols) */}
      {workspaceTab === 'audit' && (
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Honest Hiring Survival Odds */}
        <div className="xl:col-span-6 surface-card overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Реальные шансы пройти отбор прямо сейчас
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Считается по подтверждённой практике, Hard/Expert, портфолио и мокам (без завышения самооценкой)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('skills')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Карта грейдов
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {audit.hiringOdds.map((item) => {
                const barColor =
                  item.id === 'rtl_middle'
                    ? 'bg-slate-400 dark:bg-slate-600'
                    : item.probabilityPercent >= 60
                      ? 'bg-emerald-600 dark:bg-emerald-500'
                      : item.probabilityPercent >= 30
                        ? 'bg-amber-500 dark:bg-amber-400'
                        : 'bg-red-500 dark:bg-red-500';

                return (
                  <div key={item.id} className="p-5 space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.label}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {item.salaryRange} · {item.verdict}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white shrink-0">
                        {item.probabilityPercent}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-300 ${barColor}`}
                        style={{ width: `${item.probabilityPercent}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        Главный блокер:{' '}
                      </span>
                      {item.keyBlocker}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
            <span>{audit.honestFinishNote}</span>
            {audit.honestFinishIso && (
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
                Реальный финиш: {formatIsoDateRu(audit.honestFinishIso)}
              </span>
            )}
          </div>
        </div>

        {/* Right: Brutally Honest Diagnostics & Blind Spots */}
        <div className="xl:col-span-6 surface-card overflow-hidden flex flex-col justify-between">
          <div>
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Честные риски и слепые зоны подготовки
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Автоматический аудит по вашим задачам, чек-листам, заметкам и трекеру интервью
              </p>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {audit.flags.map((flag) => {
                const Icon =
                  flag.severity === 'critical'
                    ? ShieldAlert
                    : flag.severity === 'warning'
                      ? AlertTriangle
                      : CheckCircle2;
                const iconColor =
                  flag.severity === 'critical'
                    ? 'text-red-600 dark:text-red-400'
                    : flag.severity === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400';

                return (
                  <div key={flag.id} className="p-4 sm:px-5 flex items-start gap-3">
                    <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {flag.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {flag.detail}
                      </p>
                      {flag.actionHint && (
                        <p className="text-[11px] text-blue-700 dark:text-blue-400 font-medium">
                          Что делать: {flag.actionHint}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {missingBoostPacks.length > 0 && (
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Закрыть рыночные пробелы плана:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {missingBoostPacks.map((st) => (
                  <button
                    key={st.pack.id}
                    type="button"
                    disabled={addingBoostId === st.pack.id}
                    onClick={() => onAddBoostPack(st.pack.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {addingBoostId === st.pack.id
                      ? 'Добавляем...'
                      : `+ ${st.pack.shortLabel} (${st.missingBlueprints.length})`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {/* TAB 2: Market News & Russian Employers Dossier */}
      {workspaceTab === 'news' && (
      <div className="space-y-7">
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Newspaper className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Новости и реальный пульс рынка RTL / RISC-V / YADRO
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Проверенная сводка 2025–2026 + обновление из веб-поиска по кнопке с указанием источников
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg">
              {TOPIC_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setNewsTopic(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    newsTopic === opt.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={fetchingLive}
              onClick={() => void handleFetchLiveNews(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${fetchingLive ? 'animate-spin' : ''}`} />
              {fetchingLive ? 'Загружаем...' : 'Свежий срез из сети'}
            </button>
          </div>
        </div>

        {/* Live Fetch Error Notice */}
        {liveError && (
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-amber-50/80 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
            <span>{liveError}</span>
            <button
              type="button"
              onClick={() => setLiveError(null)}
              className="underline font-medium shrink-0"
            >
              Скрыть
            </button>
          </div>
        )}

        {/* Live Grounded Digest (when fetched) */}
        {liveNews && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20">
            <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                  Свежая поисковая сводка · обновлено в {formatLiveTimestamp(liveNews.updatedAtIso)}
                  {liveNews.cached ? ' · из кэша' : ''}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-200">{liveNews.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => setLiveNews(null)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white underline shrink-0"
              >
                Свернуть срез
              </button>
            </div>

            <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {liveNews.items.map((item, idx) => (
                <article key={`live_${idx}`} className="px-5 py-4 space-y-1.5">
                  <p className="text-[11px] font-mono tabular-nums text-blue-700 dark:text-blue-400">
                    {item.dateLabel} · {item.category} · Веб-поиск
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.summary}
                  </p>
                  <p className="text-xs text-slate-800 dark:text-slate-200">
                    <span className="font-semibold text-amber-800 dark:text-amber-400">
                      Честный вывод:{' '}
                    </span>
                    {item.honestTakeaway}
                  </p>
                </article>
              ))}
            </div>

            {liveNews.sources.length > 0 && (
              <div className="px-5 py-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Источники поиска:
                </span>
                {liveNews.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <span className="max-w-[220px] truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Grounded Verified Baseline News Feed */}
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filteredBaselineNews.map((item) => (
            <article key={item.id} className="px-5 py-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  {item.dateLabel} · {item.category} · {item.sourceLabel}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {item.summary}
              </p>
              <p className="text-xs text-slate-800 dark:text-slate-200 pt-0.5">
                <span className="font-semibold text-amber-800 dark:text-amber-400">
                  Честный вывод для кандидата:{' '}
                </span>
                {item.honestTakeaway}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Russian Employers Dossier & Entry Paths Reality */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Куда реально заходить в РФ: компании и стратегии входа
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Сравнение дизайн-центров, сезонных окон стажировок и реального порога входа по трекам
            </p>
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg self-start sm:self-center">
            <button
              type="button"
              onClick={() => setMarketTableTab('employers')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                marketTableTab === 'employers'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Работодатели РФ ({RUSSIAN_RTL_EMPLOYERS.length})
            </button>
            <button
              type="button"
              onClick={() => setMarketTableTab('paths')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                marketTableTab === 'paths'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              RTL vs FPGA vs DV/UVM
            </button>
          </div>
        </div>

        {marketTableTab === 'employers' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-3 px-5">Компания и локация</th>
                  <th className="py-3 px-4">Реальная дверь входа и сезон</th>
                  <th className="py-3 px-4">Вилки (net, руб/мес)</th>
                  <th className="py-3 px-5">Честный порог отбора</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {RUSSIAN_RTL_EMPLOYERS.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors align-top"
                  >
                    <td className="py-3.5 px-5 min-w-[200px]">
                      <p className="font-semibold text-slate-900 dark:text-white">{emp.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {emp.cities}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                        {emp.focus}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 min-w-[210px]">
                      <p className="text-slate-800 dark:text-slate-200 font-medium">
                        {emp.entryDoor}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1">
                        {emp.seasonWindow}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 min-w-[180px] font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {emp.salaryNet}
                    </td>
                    <td className="py-3.5 px-5 min-w-[230px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {emp.honestBar}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
            {ENTRY_PATH_REALITY.map((path) => (
              <div key={path.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {path.role}
                    </h3>
                    <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                      Покрытие плана: {path.roadmapFitPercent}%
                    </span>
                  </div>

                  <div className="space-y-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    <p>
                      Сложность входа: <strong className="font-sans text-slate-900 dark:text-white">{path.entryDifficulty}</strong>
                    </p>
                    <p>
                      Спрос: <strong className="font-sans text-slate-900 dark:text-white">{path.demandLevel}</strong>
                    </p>
                    <p>
                      Junior net: <strong className="text-slate-900 dark:text-white">{path.juniorSalaryNet}</strong>
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <p className="text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        План закрывает:{' '}
                      </span>
                      {path.whatRoadmapCovers}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        Чего не хватает:{' '}
                      </span>
                      {path.whatIsMissing}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-800 dark:text-slate-200 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <span className="font-semibold">Стратегия: </span>
                  {path.honestAdvice}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
      </div>
      )}

      {/* TAB 3: Personal Hiring, Mock Interviews & Portfolio Tracking Hub */}
      {workspaceTab === 'tracker' && (
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Личный трекер найма, мок-собеседований и портфолио
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Сохраняется локально в браузере и сразу обновляет честную оценку готовности выше
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-lg self-start md:self-center">
            <button
              type="button"
              onClick={() => setTrackerTab('applications')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                trackerTab === 'applications'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Отклики ({tracking.applications.length})
            </button>
            <button
              type="button"
              onClick={() => setTrackerTab('mocks')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                trackerTab === 'mocks'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              Мок-собесы ({tracking.mockInterviews.length})
            </button>
            <button
              type="button"
              onClick={() => setTrackerTab('portfolio')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                trackerTab === 'portfolio'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              Портфолио ({audit.portfolioDoneCount}/{audit.portfolioTotalCount})
            </button>
          </div>
        </div>

        {/* Sub-tab 1: Applications Funnel */}
        {trackerTab === 'applications' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Быстро добавить в воронку:
                </span>
                {QUICK_EMPLOYER_PRESETS.map((preset) => (
                  <button
                    key={preset.company}
                    type="button"
                    onClick={() => handleQuickAddPreset(preset)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    {preset.company}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleAddApplication}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end"
              >
                <div className="lg:col-span-3 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Компания
                  </label>
                  <input
                    type="text"
                    required
                    value={appCompany}
                    onChange={(e) => setAppCompany(e.target.value)}
                    placeholder="Напр. YADRO / Syntacore"
                    className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="lg:col-span-3 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Роль / программа
                  </label>
                  <input
                    type="text"
                    value={appRole}
                    onChange={(e) => setAppRole(e.target.value)}
                    placeholder="Junior RTL / Стажёр"
                    className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="lg:col-span-2 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Этап
                  </label>
                  <select
                    value={appStage}
                    onChange={(e) => setAppStage(e.target.value as ApplicationStage)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {(Object.keys(APPLICATION_STAGE_META) as ApplicationStage[]).map((st) => (
                      <option key={st} value={st}>
                        {APPLICATION_STAGE_META[st].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-2 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Вилка / цель
                  </label>
                  <input
                    type="text"
                    value={appSalary}
                    onChange={(e) => setAppSalary(e.target.value)}
                    placeholder="110–150к ₽"
                    className="w-full px-3 py-1.5 rounded-lg text-xs font-mono border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Добавить
                  </button>
                </div>
                <div className="sm:col-span-2 lg:col-span-12 space-y-1">
                  <input
                    type="text"
                    value={appNote}
                    onChange={(e) => setAppNote(e.target.value)}
                    placeholder="Честный разбор: какие вопросы задавали, на чём застрял или почему отказ..."
                    className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </form>
            </div>

            {tracking.applications.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Воронка откликов пока пуста
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Добавьте целевые компании кнопками выше (например, YADRO Импульс и Syntacore), чтобы фиксировать окна набора, тестовые задания и честный разбор каждого отказа.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {tracking.applications.map((app) => (
                  <div
                    key={app.id}
                    className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {app.company}
                        </span>
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {app.role}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          · {formatIsoDateRu(app.dateIso)} · {app.salaryTarget}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={app.postMortemNote}
                        onChange={(e) => handleUpdateApplicationNote(app.id, e.target.value)}
                        placeholder="Добавить разбор интервью / причины отказа..."
                        className="w-full text-xs bg-transparent text-slate-600 dark:text-slate-300 placeholder:text-slate-400 focus:outline-none focus:underline"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={app.stage}
                        onChange={(e) =>
                          handleChangeApplicationStage(app.id, e.target.value as ApplicationStage)
                        }
                        aria-label={`Этап для ${app.company}`}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 ${APPLICATION_STAGE_META[app.stage].colorClass}`}
                      >
                        {(Object.keys(APPLICATION_STAGE_META) as ApplicationStage[]).map((st) => (
                          <option key={st} value={st} className="text-slate-900 dark:text-white">
                            {APPLICATION_STAGE_META[st].label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleDeleteApplication(app.id)}
                        aria-label={`Удалить ${app.company}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sub-tab 2: Timed Mock Interviews & Livecoding Log */}
        {trackerTab === 'mocks' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 dark:text-slate-300">
                  Фиксируйте прогоны с чистого листа на таймер (45–60 мин, без подглядывания в прошлые решения).
                </span>
                <div className="flex items-center gap-3">
                  {audit.mockCleanRatePercent !== null && (
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      Индекс прохождения: {audit.mockCleanRatePercent}%
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onOpenInterviewDrill}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors whitespace-nowrap"
                  >
                    <Brain className="w-3.5 h-3.5" />
                    Блиц-тренажёр (24 вопроса)
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleAddMockInterview}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end"
              >
                <div className="lg:col-span-4 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Тема лайвкодинга / устного разбора
                  </label>
                  <input
                    type="text"
                    required
                    value={mockTopic}
                    onChange={(e) => setMockTopic(e.target.value)}
                    placeholder="Напр. Async FIFO + Gray pointers с чистого листа"
                    className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="lg:col-span-2 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Минуты
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={240}
                    value={mockDuration}
                    onChange={(e) => setMockDuration(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="lg:col-span-3 space-y-1">
                  <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Честный результат
                  </label>
                  <select
                    value={mockOutcome}
                    onChange={(e) => setMockOutcome(e.target.value as MockInterviewOutcome)}
                    className="w-full px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="clean">Решил чисто</option>
                    <option value="hints">С подсказками</option>
                    <option value="failed">Срезался / не уложился</option>
                  </select>
                </div>
                <div className="lg:col-span-3">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Записать мок
                  </button>
                </div>
                <div className="sm:col-span-2 lg:col-span-12">
                  <input
                    type="text"
                    value={mockWeakSpots}
                    onChange={(e) => setMockWeakSpots(e.target.value)}
                    placeholder="На чём запнулся: формула setup/hold, сброс указателя full, забыл valid/ready skid buffer..."
                    className="w-full px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </form>
            </div>

            {tracking.mockInterviews.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Ещё нет записей таймерных мок-собеседований
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Поставьте таймер на 45 минут, напишите FSM, Round-Robin Arbiter или Async FIFO без подсказок и честно отметьте результат — это самый быстрый способ увидеть реальный уровень перед YADRO.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {tracking.mockInterviews.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {entry.topic}
                        </span>
                        <span
                          className={`text-xs font-medium ${MOCK_OUTCOME_META[entry.outcome].colorClass}`}
                        >
                          · {MOCK_OUTCOME_META[entry.outcome].label}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          · {formatIsoDateRu(entry.dateIso)} · {entry.durationMin} мин
                        </span>
                      </div>
                      {entry.weakSpots && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Слабые места: {entry.weakSpots}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteMock(entry.id)}
                      aria-label={`Удалить запись ${entry.topic}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sub-tab 3: Hiring-Grade GitHub Portfolio Checklist */}
        {trackerTab === 'portfolio' && (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-900/40">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Минимальный инженерный стандарт GitHub-проекта (RV32I CPU или ASIC GDSII), с которым не стыдно идти на тех. интервью в YADRO / Syntacore.
              </p>
              <span className="font-mono tabular-nums text-xs font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                Готово: {audit.portfolioDoneCount} / {audit.portfolioTotalCount}
              </span>
            </div>

            {PORTFOLIO_CHECKLIST_ITEMS.map((item) => {
              const checked = Boolean(tracking.portfolioChecks[item.id]);
              return (
                <label
                  key={item.id}
                  className="px-5 py-4 flex items-start gap-3.5 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => handleTogglePortfolioItem(item.id)}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="space-y-1 min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        checked
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.detail}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Зачем на интервью:{' '}
                      </span>
                      {item.whyInterviewersCare}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Bottom quick link back to tasks/review */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Совет: отмечайте задачи выполненными только после Verilator -Wall и Yosys — тогда аудит покажет реальную готовность к интервью.
        </span>
        <button
          type="button"
          onClick={() => onNavigateView('tasks')}
          className="inline-flex items-center gap-1 font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
        >
          Открыть таблицу задач
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
