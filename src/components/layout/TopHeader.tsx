import React, { useState } from 'react';
import { Globe, Lock, LogOut, Menu, MonitorDown, Moon, Sun, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { APP_MODULES } from '../../i18n/translations';
import type { Language, NavModuleId, ThemeMode } from '../../types/app';
import { DownloadAppModal } from '../ui/DownloadAppModal';

export function TopHeader({
  activeModule,
  lang,
  theme,
  onToggleLanguage,
  onToggleTheme,
  onOpenMobileNav,
  onOpenWizard,
}: {
  activeModule: NavModuleId;
  lang: Language;
  theme: ThemeMode;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onOpenMobileNav: () => void;
  onOpenWizard: () => void;
}) {
  const { user, hasPermission, lockScreen, logout } = useAuth();
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const current = APP_MODULES.find((m) => m.id === activeModule);

  return (
    <>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open menu'}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="hidden text-slate-400 sm:inline dark:text-slate-500">
              OTS Business Desk
            </span>
            <span className="hidden text-slate-300 sm:inline dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <h1 className="truncate font-semibold text-slate-900 dark:text-slate-100">
              {current ? (lang === 'bn' ? current.labelBn : current.labelEn) : 'Dashboard'}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {user && (
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs md:flex dark:border-slate-800 dark:bg-slate-950">
              <User className="h-3.5 w-3.5 text-[#0A7B9C] dark:text-[#1FBBE8]" />
              <span className="font-semibold text-slate-800 dark:text-slate-200">{user.full_name}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                ({lang === 'bn' ? user.role_name_bn : user.role_name_en})
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDownloadModalOpen(true)}
            title={lang === 'bn' ? 'পিসিতে ডেস্কটপ অ্যাপ ইনস্টল করুন' : 'Download for PC'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1FBBE8]/45 bg-[#1FBBE8]/10 px-2.5 py-1.5 text-xs font-semibold text-[#086580] transition-colors hover:bg-[#1FBBE8]/20 dark:border-[#1FBBE8]/40 dark:bg-[#1FBBE8]/15 dark:text-[#66d7f5] dark:hover:bg-[#1FBBE8]/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MonitorDown className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {lang === 'bn' ? 'পিসির জন্য ডাউনলোড' : 'Download for PC'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            title="Alt+L"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title="Alt+T"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user && (
            <>
              <button
                type="button"
                onClick={() => void lockScreen()}
                title={lang === 'bn' ? 'অ্যাকাউন্ট লক করুন' : 'Lock Screen'}
                aria-label={lang === 'bn' ? 'অ্যাকাউন্ট লক' : 'Lock Screen'}
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                title={lang === 'bn' ? 'লগআউট' : 'Sign Out'}
                aria-label={lang === 'bn' ? 'লগআউট' : 'Sign Out'}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === 'bn' ? 'লগআউট' : 'Logout'}</span>
              </button>
            </>
          )}

          {hasPermission('settings.edit') && (
            <button
              type="button"
              onClick={onOpenWizard}
              className="hidden rounded-lg bg-[#0A7B9C] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#086580] xl:inline-flex whitespace-nowrap shrink-0 dark:bg-[#1FBBE8] dark:text-slate-950 dark:hover:bg-[#15a8d4] cursor-pointer"
            >
              {lang === 'bn' ? 'সেটআপ উইজার্ড' : 'Setup Wizard'}
            </button>
          )}
        </div>
      </header>

      <DownloadAppModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        lang={lang}
      />
    </>
  );
}
