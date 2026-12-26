import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Laptop,
  MonitorDown,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import type { Language } from '../../types/app';
import {
  downloadDesktopZipPackage,
  downloadLauncher,
  getSafeAppOrigin,
  LAUNCHER_FILENAMES,
  type LauncherKind,
} from '../../utils/downloadLauncher';
import { BrandLogo } from './Primitives';

interface DownloadAppModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
}

export const DownloadAppModal: React.FC<DownloadAppModalProps> = ({ open, onClose, lang }) => {
  const { isInstallable, isInstalled, isStandalone, isInIframe, isIOS, install, launchTopLevel } =
    usePWAInstall();
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [downloadedKind, setDownloadedKind] = useState<LauncherKind | 'zip' | null>(null);
  const [installNotice, setInstallNotice] = useState<string | null>(null);

  const safeOrigin = getSafeAppOrigin();
  const runCommand = `msedge.exe --app="${safeOrigin}"`;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleInstall = async () => {
    setInstallNotice(null);
    const outcome = await install();
    if (outcome === 'accepted') {
      setInstallNotice(
        lang === 'bn'
          ? 'OTS Business Desk সফলভাবে আপনার ডিভাইসে ইনস্টল হয়েছে।'
          : 'OTS Business Desk has been installed successfully.'
      );
    } else if (outcome === 'dismissed') {
      setInstallNotice(
        lang === 'bn'
          ? 'ইনস্টলেশন বাতিল করা হয়েছে। চাইলে যেকোনো সময় আবার চেষ্টা করতে পারেন।'
          : 'Installation was cancelled. You can install anytime from here.'
      );
    }
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(runCommand);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2200);
    } catch {
      // Fallback for restricted clipboard contexts
      const input = document.createElement('input');
      input.value = runCommand;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2200);
    }
  };

  const handleDownloadScript = (kind: LauncherKind) => {
    downloadLauncher(kind);
    setDownloadedKind(kind);
    window.setTimeout(() => setDownloadedKind(null), 3500);
  };

  const handleDownloadZip = () => {
    downloadDesktopZipPackage();
    setDownloadedKind('zip');
    window.setTimeout(() => setDownloadedKind(null), 3500);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : safeOrigin;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-app-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-5 py-4 sm:px-6 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center gap-3">
            <BrandLogo size={38} />
            <div>
              <h2
                id="download-app-modal-title"
                className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100"
              >
                {lang === 'bn'
                  ? 'কম্পিউটারে OTS Business Desk ইনস্টল করুন'
                  : 'Install OTS Business Desk on PC'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'অ্যান্টিভাইরাস সতর্কতা ছাড়াই আলাদা ডেস্কটপ অ্যাপ হিসেবে ব্যবহার করুন'
                  : 'Dedicated desktop window experience — zero antivirus warnings'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Tier 1: Recommended PWA */}
          <section className="rounded-xl border border-[#1FBBE8]/45 bg-[#1FBBE8]/8 p-4 dark:border-[#1FBBE8]/35 dark:bg-[#1FBBE8]/10">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {lang === 'bn'
                      ? '১. এক ক্লিকে ডেস্কটপ অ্যাপ ইনস্টল (সর্বোত্তম)'
                      : '1. One-Click Desktop App Install (Recommended)'}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'bn'
                      ? 'দ্রুততম, নিরাপদ এবং কোনো অ্যান্টিভাইরাস ওয়ার্নিং ছাড়াই সরাসরি ব্রাউজার থেকে ইনস্টল করুন।'
                      : 'Fastest and safest option. Native Chrome/Edge app window with offline caching.'}
                  </p>
                </div>
              </div>
              <span className="rounded-md bg-[#0A7B9C] px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-[#1FBBE8] dark:text-slate-950">
                {lang === 'bn' ? 'প্রস্তাবিত' : 'Recommended'}
              </span>
            </div>

            <div className="mt-3.5 space-y-3">
              {isInstalled || isStandalone ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {isStandalone
                      ? lang === 'bn'
                        ? 'আপনি ইতিমধ্যেই ডেস্কটপ অ্যাপ মোডে OTS Business Desk ব্যবহার করছেন।'
                        : 'You are already running OTS Business Desk in Desktop App mode.'
                      : lang === 'bn'
                        ? 'অ্যাপটি সফলভাবে ইনস্টল করা হয়েছে! আপনার ডেস্কটপ বা টাস্কবার থেকে চালু করুন।'
                        : 'App is already installed! Launch it from your Desktop or Taskbar.'}
                  </span>
                </div>
              ) : isInIframe ? (
                <div className="space-y-2.5 rounded-lg border border-amber-300/80 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                  <p>
                    {lang === 'bn'
                      ? 'প্রিভিউ ফ্রেমের ভেতরে সরাসরি ইনস্টল বাটন কাজ করে না। নিচের বাটনে ক্লিক করে নতুন ট্যাবে খুলুন এবং সেখান থেকে ১ ক্লিকে ইনস্টল করুন।'
                      : 'Browser install prompts are restricted inside embedded frames. Open in a new tab to install in one click.'}
                  </p>
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      e.preventDefault();
                      launchTopLevel();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A7B9C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#086580] dark:bg-[#1FBBE8] dark:text-slate-950 dark:hover:bg-[#15a8d4]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>
                      {lang === 'bn'
                        ? 'ইনস্টল করতে নতুন ট্যাবে খুলুন'
                        : 'Launch in New Tab to Install'}
                    </span>
                  </a>
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void handleInstall()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0A7B9C] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#086580] dark:bg-[#1FBBE8] dark:text-slate-950 dark:hover:bg-[#15a8d4] cursor-pointer"
                >
                  <MonitorDown className="h-4 w-4" />
                  <span>
                    {lang === 'bn' ? 'এখনই ডেস্কটপ অ্যাপ ইনস্টল করুন' : 'Install Desktop App Now'}
                  </span>
                </button>
              ) : isIOS ? (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {lang === 'bn' ? (
                    <span>
                      Safari-এর <strong>Share</strong> আইকনে ট্যাপ করে{' '}
                      <strong>Add to Home Screen</strong> নির্বাচন করুন।
                    </span>
                  ) : (
                    <span>
                      Tap Safari&apos;s <strong>Share</strong> button, then select{' '}
                      <strong>Add to Home Screen</strong>.
                    </span>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {lang === 'bn' ? (
                    <span>
                      Chrome বা Edge ব্রাউজারের অ্যাড্রেস বারে থাকা <strong>Install</strong> আইকন
                      অথবা মেনু (<strong>⋮</strong>) → <strong>Install OTS Business Desk</strong>{' '}
                      নির্বাচন করুন।
                    </span>
                  ) : (
                    <span>
                      In Chrome or Edge, click the <strong>Install</strong> icon in the address bar
                      or open Menu (<strong>⋮</strong>) → <strong>Install OTS Business Desk</strong>.
                    </span>
                  )}
                </div>
              )}

              {installNotice && (
                <p className="text-xs font-medium text-[#086580] dark:text-[#66d7f5]">
                  {installNotice}
                </p>
              )}

              {/* 3-step taskbar pin guide */}
              <div className="grid gap-2 pt-1 sm:grid-cols-3">
                {[
                  {
                    step: lang === 'bn' ? '১' : '1',
                    text:
                      lang === 'bn'
                        ? 'ইনস্টল বাটন বা অ্যাড্রেস বারের আইকনে ক্লিক করুন'
                        : 'Click Install or the browser bar icon',
                  },
                  {
                    step: lang === 'bn' ? '২' : '2',
                    text:
                      lang === 'bn'
                        ? 'পপ-আপে "Install" নিশ্চিত করুন'
                        : 'Confirm "Install" in the popup',
                  },
                  {
                    step: lang === 'bn' ? '৩' : '3',
                    text:
                      lang === 'bn'
                        ? 'টাস্কবার বা Start মেনুতে পিন করে রাখুন'
                        : 'Pin the app icon to your Taskbar',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-white/90 px-2.5 py-2 text-[11px] text-slate-600 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-300"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0A7B9C]/15 font-mono text-[10px] font-bold text-[#0A7B9C] dark:bg-[#1FBBE8]/20 dark:text-[#66d7f5]">
                      {item.step}
                    </span>
                    <span>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Tier 2: Zero-Download Windows Run Command */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'bn'
                  ? '২. ডাউনলোড ছাড়াই তাৎক্ষণিক উইন্ডোজ রান কমান্ড'
                  : '2. Zero-Download Windows Run Command (Win + R)'}
              </h3>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'কীবোর্ডে Win + R চেপে নিচের কমান্ডটি পেস্ট করে Enter চাপুন:'
                : 'Press Win + R on Windows, paste this command, and hit Enter:'}
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <code className="flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                {runCommand}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyCommand()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedCmd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Tier 3: Direct Launcher Scripts */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center gap-2">
              <Laptop className="h-4 w-4 shrink-0 text-slate-600 dark:text-slate-300" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'bn'
                  ? '৩. সরাসরি ডেস্কটপ লঞ্চার স্ক্রিপ্ট ডাউনলোড'
                  : '3. Direct Desktop Launcher Scripts'}
              </h3>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'কোনো ZIP এক্সট্র্যাক্ট ছাড়াই সরাসরি ডেস্কটপ শর্টকাট বা লঞ্চার ডাউনলোড করুন।'
                : 'Lightweight scripts that open OTS Business Desk in a standalone app window.'}
            </p>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleDownloadScript('bat')}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-[#0A7B9C] hover:bg-[#1FBBE8]/10 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-[#1FBBE8] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Windows Launcher (.bat)
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    Edge / Chrome / Brave App Mode
                  </div>
                </div>
                <Download className="h-4 w-4 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
              </button>

              <button
                type="button"
                onClick={() => handleDownloadScript('cmd')}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-[#0A7B9C] hover:bg-[#1FBBE8]/10 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-[#1FBBE8] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Desktop Shortcut Setup (.cmd)
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'ডেস্কটপে শর্টকাট তৈরি করে' : 'Creates Windows Desktop shortcut'}
                  </div>
                </div>
                <Download className="h-4 w-4 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
              </button>

              <button
                type="button"
                onClick={() => handleDownloadScript('sh')}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-[#0A7B9C] hover:bg-[#1FBBE8]/10 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-[#1FBBE8] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    macOS / Linux Launcher (.sh)
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    Edge / Chrome / Chromium / Default
                  </div>
                </div>
                <Download className="h-4 w-4 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
              </button>

              <button
                type="button"
                onClick={handleDownloadZip}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left transition-colors hover:border-[#0A7B9C] hover:bg-[#1FBBE8]/10 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-[#1FBBE8] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? 'সম্পূর্ণ প্যাক (.zip)' : 'All Launchers Bundle (.zip)'}
                  </div>
                  <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    .bat + .cmd + .sh + Guide
                  </div>
                </div>
                <FolderArchive className="h-4 w-4 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
              </button>
            </div>

            {downloadedKind && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {downloadedKind === 'zip'
                    ? lang === 'bn'
                      ? 'ডাউনলোড শুরু হয়েছে: OTS-Business-Desk-Desktop-Pack.zip'
                      : 'Download started: OTS-Business-Desk-Desktop-Pack.zip'
                    : lang === 'bn'
                      ? `ডাউনলোড শুরু হয়েছে: ${LAUNCHER_FILENAMES[downloadedKind]}`
                      : `Download started: ${LAUNCHER_FILENAMES[downloadedKind]}`}
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-[11px] text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <span>
            {lang === 'bn'
              ? 'OTS Business Desk · অর্গানিক ট্রাফিক সলিউশন বিডি'
              : 'OTS Business Desk · Organic Traffic Solution BD'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1 font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
