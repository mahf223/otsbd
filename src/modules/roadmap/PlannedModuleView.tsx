import React from 'react';
import { ArrowLeft, Database } from 'lucide-react';
import { SecondaryButton, SectionCard } from '../../components/ui/Primitives';
import { toLocalDigits, type ModuleDefinition } from '../../i18n/translations';
import type { Language, NavModuleId, NumeralFormat } from '../../types/app';

export function PlannedModuleView({
  module,
  lang,
  numeralFormat,
  onNavigate,
}: {
  module: ModuleDefinition;
  lang: Language;
  numeralFormat: NumeralFormat;
  onNavigate: (id: NavModuleId) => void;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      <SectionCard
        title={lang === 'bn' ? module.labelBn : module.labelEn}
        subtitle={
          lang === 'bn'
            ? `নির্ধারিত বাস্তবায়ন: পর্ব ${toLocalDigits(module.phase, numeralFormat)}`
            : `Scheduled implementation: Phase ${module.phase}`
        }
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {lang === 'bn' ? module.descriptionBn : module.descriptionEn}
          </p>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {lang === 'bn' ? 'পর্ব ১ স্থিতি: স্বচ্ছভাবে অপেক্ষমাণ' : 'Phase 1 Status: Not Yet Implemented'}
            </p>
            <p className="mt-1 leading-relaxed">
              {lang === 'bn'
                ? 'এই সংস্করণে শুধুমাত্র পর্ব ১ (প্রজেক্ট ফাউন্ডেশন, SQLite ডাটাবেস স্কিমা এবং ব্যবসা সেটআপ উইজার্ড) সম্পন্ন করা হয়েছে। পর্ব ১ যাচাইয়ের পর এই মডিউলটি কার্যকর করা হবে।'
                : 'Only Phase 1 (project foundation, SQLite schema, and Business Setup Wizard) is implemented right now. No fake or placeholder transactions are shown here.'}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Database className="h-3.5 w-3.5" />
              <span>
                {lang === 'bn'
                  ? 'মাইগ্রেশন ০০১-এ প্রস্তুতকৃত SQLite টেবিল:'
                  : 'SQLite tables already prepared in Migration 001:'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-xs text-slate-700 dark:text-slate-300">
              {module.preparedTables.map((t, idx) => (
                <React.Fragment key={t}>
                  <span>{t}</span>
                  {idx < module.preparedTables.length - 1 && (
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <SecondaryButton type="button" onClick={() => onNavigate('dashboard')}>
              <ArrowLeft className="h-4 w-4" />
              <span>{lang === 'bn' ? 'ড্যাশবোর্ডে ফিরুন' : 'Back to Dashboard'}</span>
            </SecondaryButton>
            <SecondaryButton type="button" onClick={() => onNavigate('backup')}>
              <span>{lang === 'bn' ? 'ডাটাবেস যাচাই দেখুন' : 'Inspect Database'}</span>
            </SecondaryButton>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
