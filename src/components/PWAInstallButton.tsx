import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'sidebar';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'topbar',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Suppress install UI completely when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(false);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0F766E] dark:text-[#5EEAD4] bg-[#0F766E]/[0.08] dark:bg-[#14B8A6]/[0.12] border border-[#0F766E]/20 dark:border-[#2DD4BF]/25 hover:bg-[#0F766E]/[0.14] dark:hover:bg-[#14B8A6]/[0.2] transition-colors whitespace-nowrap"
        >
          {isInstallable ? (
            <Download className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          )}
          {isInstallable ? 'Установить приложение' : 'На телефон (PWA)'}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleTrigger()}
          title="Установить приложение на телефон"
          aria-label="Установить приложение на телефон"
          className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-[#0F766E] dark:text-[#5EEAD4] border border-[#14B8A6]/35 dark:border-[#2DD4BF]/30 bg-white dark:bg-[#0E181E] hover:border-[#0D9488] dark:hover:border-[#5EEAD4]/60 hover:bg-blue-50/60 dark:hover:bg-[#13252C] transition-colors whitespace-nowrap shrink-0"
        >
          {isInstallable ? (
            <Download className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {isInstallable ? 'Установить' : 'На телефон'}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#041014]/65 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0E181E] border border-[#DCE7E9] dark:border-[#99F6E4]/[0.12] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[2px] w-full bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#38BDF8]" />
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="Иконка YADRO RTL"
                    className="w-11 h-11 rounded-xl border border-[#DCE7E9] dark:border-[#99F6E4]/15 shrink-0"
                  />
                  <div>
                    <h3
                      id="pwa-install-guide-title"
                      className="text-base font-bold text-slate-900 dark:text-white leading-tight"
                    >
                      Установить YADRO RTL на телефон
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Полноэкранное приложение с работой офлайн
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Закрыть окно"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                {/* iPhone / iPad Safari Guide */}
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    isIOS
                      ? 'bg-blue-50/70 dark:bg-[#10252C] border-blue-300/80 dark:border-[#2DD4BF]/35'
                      : 'bg-slate-50/70 dark:bg-[#132027] border-[#DCE7E9] dark:border-[#99F6E4]/[0.07]'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF]" />
                    iPhone / iPad (Safari)
                  </p>
                  <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Откройте эту ссылку в браузере <strong>Safari</strong>.</li>
                    <li>
                      Нажмите кнопку <strong>«Поделиться»</strong> (квадрат со стрелкой вверх внизу экрана).
                    </li>
                    <li>
                      Прокрутите вниз и выберите <strong>«На экран „Домой“»</strong> → <strong>Добавить</strong>.
                    </li>
                  </ol>
                </div>

                {/* Android Chrome Guide */}
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    isAndroid
                      ? 'bg-blue-50/70 dark:bg-[#10252C] border-blue-300/80 dark:border-[#2DD4BF]/35'
                      : 'bg-slate-50/70 dark:bg-[#132027] border-[#DCE7E9] dark:border-[#99F6E4]/[0.07]'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MoreVertical className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                    Android (Chrome / Edge / Яндекс)
                  </p>
                  <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Откройте ссылку напрямую в браузере <strong>Chrome</strong> на телефоне.</li>
                    <li>
                      Нажмите меню <strong>⋮</strong> в правом верхнем углу.
                    </li>
                    <li>
                      Выберите <strong>«Установить приложение»</strong> или <strong>«Добавить на главный экран»</strong>.
                    </li>
                  </ol>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#115E59] dark:bg-[#0D9488] dark:hover:bg-[#14B8A6] transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Ссылка скопирована
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Скопировать ссылку для телефона
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="h-10 px-4 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 border border-[#DCE7E9] dark:border-[#99F6E4]/[0.1] hover:bg-slate-50 dark:hover:bg-[#132027] transition-colors"
                >
                  Закрыть
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
