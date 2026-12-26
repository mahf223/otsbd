import React from 'react';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './Primitives';

export interface StartupSplashProps {
  stage: 'environment' | 'database' | 'settings';
  lang?: 'bn' | 'en';
}

const STEPS: Array<{
  id: StartupSplashProps['stage'];
  labelBn: string;
  labelEn: string;
}> = [
  {
    id: 'environment',
    labelBn: 'অফলাইন ডেস্কটপ পরিবেশ যাচাই হচ্ছে',
    labelEn: 'Verifying offline desktop environment',
  },
  {
    id: 'database',
    labelBn: 'স্থানীয় SQLite ডাটাবেস ও মাইগ্রেশন পরীক্ষা হচ্ছে',
    labelEn: 'Checking local SQLite database & migrations',
  },
  {
    id: 'settings',
    labelBn: 'সেটিংস ও ব্যবসা প্রোফাইল লোড হচ্ছে',
    labelEn: 'Loading application settings & business profile',
  },
];

export const StartupSplash: React.FC<StartupSplashProps> = ({ stage, lang = 'bn' }) => {
  const activeIdx = STEPS.findIndex((s) => s.id === stage);

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-center text-center">
          <BrandLogo size={56} />
          <h1 className="mt-4 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            OTS Business Desk
          </h1>
          <p className="mt-1 text-xs font-semibold text-[#0A7B9C] dark:text-[#1FBBE8]">
            অর্গানিক ট্রাফিক সলিউশন বিডি · v1.0.0
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            আপনার ব্যবসা সমস্যা সমাধান করে আপনার ব্যবসাকে বৃদ্ধি করতে আমরা কাজ করি।
          </p>
        </div>

        <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
          {STEPS.map((step, idx) => {
            const isDone = idx < activeIdx;
            const isCurrent = idx === activeIdx;
            return (
              <div
                key={step.id}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors ${
                  isCurrent
                    ? 'bg-[#1FBBE8]/10 font-medium text-slate-900 dark:text-slate-100'
                    : isDone
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#0A7B9C] dark:text-[#1FBBE8]" />
                ) : (
                  <span className="h-4 w-4 shrink-0 rounded-full border border-slate-300 dark:border-slate-700" />
                )}
                <span>{lang === 'bn' ? step.labelBn : step.labelEn}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>
            {lang === 'bn'
              ? 'সম্পূর্ণ অফলাইন · কোনো ইন্টারনেট সংযোগ প্রয়োজন নেই'
              : '100% Offline · No internet connection required'}
          </span>
        </div>
      </div>
    </div>
  );
};
