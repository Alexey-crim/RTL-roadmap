import React from 'react';
import {
  CalendarRange,
  Compass,
  Cpu,
  Download,
  Gauge,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  Moon,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { ActiveView, TrackPreference } from '../types/roadmap';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  selectedTrack: TrackPreference;
  onChangeTrack: (track: TrackPreference) => void;
  includeReserve: boolean;
  onToggleReserve: () => void;
  reviewCount: number;
  completedCount: number;
  totalCount: number;
  overallLevel: number;
  honestScore: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onExportCsv: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: ActiveView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDY_NAV: NavItem[] = [
  { id: 'overview', label: 'Сегодня и обзор', icon: LayoutDashboard },
  { id: 'weeks', label: 'Недели 01–27', icon: CalendarRange },
  { id: 'tasks', label: 'Все задачи', icon: ListChecks },
  { id: 'review', label: 'На повтор', icon: RotateCcw },
];

const CAREER_NAV: NavItem[] = [
  { id: 'skills', label: 'Уровень и шансы', icon: Gauge },
  { id: 'market', label: 'Рынок и найм', icon: Compass },
];

const TRACK_OPTIONS: { id: TrackPreference; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'cpu', label: 'CPU' },
  { id: 'asic', label: 'ASIC' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  selectedTrack,
  onChangeTrack,
  includeReserve,
  onToggleReserve,
  reviewCount,
  completedCount,
  totalCount,
  overallLevel,
  honestScore,
  darkMode,
  onToggleDarkMode,
  user,
  authReady,
  onSignIn,
  onSignOut,
  onExportCsv,
  mobileOpen,
  onCloseMobile,
}) => {
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const active = activeView === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectView(item.id);
          onCloseMobile();
        }}
        className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          active
            ? 'bg-white dark:bg-[#13242B] text-[#0F766E] dark:text-[#CCFBF1] font-semibold shadow-[0_1px_3px_rgba(11,29,34,0.06),0_0_0_1px_rgba(15,118,110,0.08)] dark:shadow-[inset_0_1px_0_rgba(153,246,228,0.08),0_2px_8px_rgba(0,0,0,0.28)]'
            : 'font-medium text-slate-600 dark:text-[#8CA8AC] hover:bg-white/60 dark:hover:bg-[#13242B]/55 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#0D9488] dark:bg-[#2DD4BF]"
          />
        )}
        <span className="flex items-center gap-2.5 truncate">
          <Icon
            className={`w-4 h-4 shrink-0 transition-colors ${
              active
                ? 'text-[#0D9488] dark:text-[#2DD4BF]'
                : 'text-slate-400 dark:text-[#5B777C]'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.id === 'review' && reviewCount > 0 && (
          <span
            className={`font-mono tabular-nums text-[11px] font-semibold ${
              active ? 'text-[#0284C7] dark:text-[#38BDF8]' : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {reviewCount}
          </span>
        )}
        {item.id === 'skills' && (
          <span
            className={`font-mono tabular-nums text-[11px] font-semibold ${
              active ? 'text-[#0F766E] dark:text-[#5EEAD4]' : 'text-blue-700 dark:text-blue-400'
            }`}
          >
            {overallLevel.toFixed(1)}
          </span>
        )}
        {item.id === 'market' && (
          <span
            className={`font-mono tabular-nums text-[11px] ${
              active ? 'text-[#0F766E]/80 dark:text-[#99F6E4]/80' : 'text-slate-400 dark:text-[#5B777C]'
            }`}
          >
            {honestScore}%
          </span>
        )}
      </button>
    );
  };

  const content = (
    <div className="flex flex-col h-full bg-[#ECF3F5] dark:bg-[#0A1217] border-r border-[#DCE7E9] dark:border-[#99F6E4]/[0.07] text-slate-900 dark:text-[#EAF3F4]">
      {/* Brand Header — Pixel-Aligned to Top Bar h-16 */}
      <div className="h-16 px-5 flex items-center justify-between shrink-0 border-b border-[#DCE7E9]/90 dark:border-[#99F6E4]/[0.07]">
        <button
          type="button"
          onClick={() => {
            onSelectView('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-[0_2px_10px_rgba(13,148,136,0.28)]">
            <Cpu className="w-4 h-4" />
          </span>
          <div className="leading-none">
            <span className="block font-display font-extrabold text-[14px] tracking-tight whitespace-nowrap text-slate-900 dark:text-white">
              YADRO RTL
            </span>
            <span className="block font-mono text-[10px] text-slate-500 dark:text-[#68868B] mt-0.5">
              Roadmap · 27 нед.
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Закрыть меню"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Navigation Groups */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-[#5E7C81]">
            Обучение
          </p>
          <nav aria-label="Разделы обучения" className="space-y-1">
            {STUDY_NAV.map(renderNavButton)}
          </nav>
        </div>

        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-[#5E7C81]">
            Карьера и рынок
          </p>
          <nav aria-label="Разделы карьеры" className="space-y-1">
            {CAREER_NAV.map(renderNavButton)}
          </nav>
        </div>

        {/* Compact Specialization & Track Progress */}
        <div className="pt-5 border-t border-[#DCE7E9] dark:border-[#99F6E4]/[0.07] px-1 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11.5px] font-medium text-slate-500 dark:text-[#7F9DA2]">
                Ветка (Н18–Н24)
              </span>
              <span className="font-mono text-[11px] text-blue-700 dark:text-blue-400 font-semibold">
                {selectedTrack === 'all' ? 'Обе' : selectedTrack.toUpperCase()}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-0.5 p-1 rounded-xl bg-[#DFEBEF] dark:bg-[#070D11] border border-[#CFE0E3] dark:border-[#99F6E4]/[0.07]">
              {TRACK_OPTIONS.map((opt) => {
                const isSelected = selectedTrack === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeTrack(opt.id)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      isSelected
                        ? 'bg-white text-[#0F766E] dark:bg-[#15272F] dark:text-[#5EEAD4] shadow-[0_1px_2px_rgba(11,29,34,0.08)]'
                        : 'text-slate-600 dark:text-[#7A969B] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between gap-2 px-1 pt-0.5 cursor-pointer select-none">
              <span className="text-xs text-slate-600 dark:text-[#86A3A8]">
                Резервные задачи
              </span>
              <input
                type="checkbox"
                checked={includeReserve}
                onChange={onToggleReserve}
                className="w-4 h-4 rounded accent-[#0D9488] cursor-pointer"
              />
            </label>
          </div>

          {/* Balanced Progress Gauge */}
          <div className="px-1 space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500 dark:text-[#7F9DA2]">Пройдено</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {percent}%{' '}
                <span className="font-normal text-slate-400 dark:text-[#5E7C81]">
                  ({completedCount}/{totalCount})
                </span>
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#D8E5E8] dark:bg-[#99F6E4]/[0.09] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8] rounded-full transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Footer Theme Switcher, Export & Account */}
      <div className="p-3.5 border-t border-[#DCE7E9] dark:border-[#99F6E4]/[0.07] space-y-2.5 shrink-0">
        {/* Segmented Light / Dark Theme Switch */}
        <div
          role="group"
          aria-label="Переключение темы"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#DFEBEF] dark:bg-[#070D11] border border-[#CFE0E3] dark:border-[#99F6E4]/[0.07]"
        >
          <button
            type="button"
            onClick={() => {
              if (darkMode) onToggleDarkMode();
            }}
            aria-pressed={!darkMode}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
              !darkMode
                ? 'bg-white text-[#0F766E] shadow-[0_1px_2px_rgba(11,29,34,0.08)]'
                : 'text-[#7A969B] hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" />
            Светлая
          </button>
          <button
            type="button"
            onClick={() => {
              if (!darkMode) onToggleDarkMode();
            }}
            aria-pressed={darkMode}
            className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
              darkMode
                ? 'bg-[#15272F] text-[#5EEAD4] shadow-[0_1px_3px_rgba(0,0,0,0.35)]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Moon className="w-3.5 h-3.5 shrink-0" />
            Тёмная
          </button>
        </div>

        <PWAInstallButton variant="sidebar" />

        <button
          type="button"
          onClick={onExportCsv}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-[#B5CCCE] bg-white/75 dark:bg-[#111E24] border border-[#DCE7E9] dark:border-[#99F6E4]/[0.07] hover:bg-white dark:hover:bg-[#16272F] hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          Экспорт CSV
        </button>

        {authReady && (
          user ? (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 dark:bg-[#111E24] border border-[#DCE7E9] dark:border-[#99F6E4]/[0.07]">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                  {user.displayName || user.email}
                </p>
                <p className="text-[11px] text-blue-700 dark:text-blue-400">
                  Синхронизировано
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Выйти"
                aria-label="Выйти из аккаунта"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] shadow-[0_2px_10px_rgba(13,148,136,0.24)] transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              Войти через Google
            </button>
          )
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[256px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#041014]/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
};
