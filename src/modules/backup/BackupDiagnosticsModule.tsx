import React, { useCallback, useEffect, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  AlertBanner,
  EmptyState,
  FormField,
  inputBaseClass,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { formatBytes, formatDateTime, formatInteger } from '../../i18n/translations';
import { api, ClientApiError } from '../../lib/api';
import {
  phase5Api,
  type BackupSettingsData,
  type BackupValidationResult,
  type EnhancedBackupRecord,
} from '../../lib/phase5-api';
import type { IntegrityReport, Language, NumeralFormat } from '../../types/app';

export function BackupDiagnosticsModule({
  lang,
  numeralFormat,
  onBackupCreated,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onBackupCreated: () => void;
}) {
  const { requestReauth, logout } = useAuth();
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [backups, setBackups] = useState<EnhancedBackupRecord[]>([]);
  const [settings, setSettings] = useState<BackupSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [note, setNote] = useState('');
  const [customDir, setCustomDir] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Restore wizard state
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [uploadedLabel, setUploadedLabel] = useState<string>('');
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<BackupValidationResult | null>(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [integrityData, backupList, backupCfg] = await Promise.all([
        api.runIntegrityCheck(),
        phase5Api.listBackupsV2(),
        phase5Api.getBackupSettings(),
      ]);
      setReport(integrityData);
      setBackups(backupList);
      setSettings(backupCfg);
    } catch (err) {
      setFeedback({
        type: 'error',
        msg:
          err instanceof ClientApiError
            ? lang === 'bn'
              ? err.payload.message_bn
              : err.payload.message_en
            : lang === 'bn'
              ? 'ডাটাবেস তথ্য লোড করা যায়নি।'
              : 'Could not load database diagnostics.',
      });
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRunIntegrity = async () => {
    setChecking(true);
    setFeedback(null);
    try {
      const result = await api.runIntegrityCheck();
      setReport(result);
      setFeedback({
        type: result.integrity_ok && result.foreign_key_violations === 0 ? 'success' : 'error',
        msg:
          result.integrity_ok && result.foreign_key_violations === 0
            ? lang === 'bn'
              ? 'SQLite অখণ্ডতা যাচাই সফল হয়েছে: কোনো ত্রুটি পাওয়া যায়নি।'
              : 'SQLite integrity check passed with zero violations.'
            : lang === 'bn'
              ? 'ডাটাবেস অখণ্ডতা পরীক্ষায় সমস্যা পাওয়া গেছে।'
              : 'Database integrity check reported issues.',
      });
    } catch {
      setFeedback({
        type: 'error',
        msg: lang === 'bn' ? 'যাচাইকরণ সম্পন্ন করা যায়নি।' : 'Integrity check failed.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingBackup(true);
    setFeedback(null);
    try {
      const created = await phase5Api.createBackupV2({
        note: note.trim() || undefined,
        destination_dir: customDir.trim() || undefined,
      });
      setBackups((prev) => [created, ...prev]);
      setNote('');
      onBackupCreated();
      setFeedback({
        type: 'success',
        msg:
          lang === 'bn'
            ? `পূর্ণাঙ্গ .otsbackup তৈরি ও যাচাই সম্পন্ন: ${created.file_name}`
            : `Verified .otsbackup archive created: ${created.file_name}`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        msg:
          err instanceof ClientApiError
            ? lang === 'bn'
              ? err.payload.message_bn
              : err.payload.message_en
            : lang === 'bn'
              ? 'ব্যাকআপ তৈরি করা যায়নি।'
              : 'Failed to create local backup.',
      });
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      const updated = await phase5Api.updateBackupSettings({
        auto_enabled: settings.auto_enabled,
        frequency: settings.frequency,
        backup_directory: settings.backup_directory,
        max_retained_auto: settings.max_retained_auto,
      });
      setSettings(updated);
      setFeedback({
        type: 'success',
        msg: lang === 'bn' ? 'স্বয়ংক্রিয় ব্যাকআপ সেটিংস সংরক্ষিত হয়েছে।' : 'Automatic backup settings saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed to save settings.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleValidateExisting = async (fileName: string) => {
    setSelectedFileName(fileName);
    setUploadedBase64(null);
    setUploadedLabel(fileName);
    setConfirmChecked(false);
    setValidationResult(null);
    setValidating(true);
    setFeedback(null);
    try {
      const res = await phase5Api.validateBackup({ file_name: fileName });
      setValidationResult(res);
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Validation failed.',
      });
    } finally {
      setValidating(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(null);
    setUploadedLabel(file.name);
    setConfirmChecked(false);
    setValidationResult(null);
    setFeedback(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setUploadedBase64(base64);
      setValidating(true);
      try {
        const val = await phase5Api.validateBackup({ archive_base64: base64 });
        setValidationResult(val);
      } catch (err) {
        setFeedback({
          type: 'error',
          msg: err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Invalid backup file.',
        });
      } finally {
        setValidating(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExecuteRestore = async () => {
    if (!validationResult || !confirmChecked) return;
    setRestoring(true);
    setFeedback(null);
    try {
      const res = await phase5Api.restoreBackup({
        file_name: selectedFileName ?? undefined,
        archive_base64: uploadedBase64 ?? undefined,
        confirm_replace: true,
      });
      setValidationResult(null);
      setSelectedFileName(null);
      setUploadedBase64(null);
      setConfirmChecked(false);
      setFeedback({
        type: 'success',
        msg:
          lang === 'bn'
            ? `রিস্টোর সফলভাবে সম্পন্ন হয়েছে! পূর্বের ডাটাবেসের সুরক্ষা ব্যাকআপ: ${res.safety_backup_file}। নিরাপত্তার জন্য পুনরায় লগইন করুন।`
            : `Restore completed safely! Safety snapshot: ${res.safety_backup_file}. Please sign in again.`,
      });
      await logout();
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'REAUTH_REQUIRED') {
        setRestoring(false);
        const ok = await requestReauth();
        if (ok) await handleExecuteRestore();
        return;
      }
      setFeedback({
        type: 'error',
        msg: err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Restore failed and rolled back.',
      });
    } finally {
      setRestoring(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      {feedback && (
        <AlertBanner variant={feedback.type} message={feedback.msg} onDismiss={() => setFeedback(null)} />
      )}

      {/* Manual Versioned .otsbackup Creation */}
      <SectionCard
        title={lang === 'bn' ? 'ম্যানুয়াল ব্যাকআপ তৈরি করুন (.otsbackup)' : 'Create Versioned Backup (.otsbackup)'}
        subtitle={
          lang === 'bn'
            ? 'WAL-নিরাপদ SQLite স্ন্যাপশট, সেটিংস, লোগো, পণ্যের ছবি এবং SHA-256 চেকসাম মেনিফেস্টসহ পূর্ণাঙ্গ আর্কাভ।'
            : 'Bundles consistent WAL-safe SQLite snapshot, settings, logo, product images & SHA-256 manifest.'
        }
      >
        <form onSubmit={handleCreateBackup} className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={lang === 'bn' ? 'ব্যাকআপ নোট (যেমন: মাসিক ক্লোজিং)' : 'Backup note (e.g. Monthly closing)'}
            className={inputBaseClass}
          />
          <input
            type="text"
            value={customDir}
            onChange={(e) => setCustomDir(e.target.value)}
            placeholder={lang === 'bn' ? 'ঐচ্ছিক গন্তব্য ফোল্ডার' : 'Optional destination folder'}
            className={inputBaseClass}
          />
          <PrimaryButton type="submit" disabled={creatingBackup}>
            <Database className="h-4 w-4" />
            <span>
              {creatingBackup
                ? lang === 'bn' ? 'তৈরি হচ্ছে...' : 'Creating...'
                : lang === 'bn' ? 'পূর্ণাঙ্গ ব্যাকআপ নিন' : 'Create .otsbackup'}
            </span>
          </PrimaryButton>
        </form>
      </SectionCard>

      {/* Safe Multi-Step Restore Wizard */}
      <SectionCard
        title={lang === 'bn' ? 'নিরাপদ রিস্টোর সিস্টেম (Safe Restore)' : 'Safe Multi-Step Restore'}
        subtitle={
          lang === 'bn'
            ? 'রিস্টোরের পূর্বে চেকসাম, স্কিমা ও SQLite অখণ্ডতা যাচাই করা হয় এবং স্বয়ংক্রিয়ভাবে একটি সুরক্ষা ব্যাকআপ নেওয়া হয়।'
            : 'Validates checksums, schema compatibility & SQLite integrity before taking a mandatory safety snapshot and swapping.'
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
            <Upload className="h-4 w-4" />
            <span>{lang === 'bn' ? '.otsbackup ফাইল নির্বাচন করুন' : 'Choose .otsbackup File'}</span>
            <input type="file" accept=".otsbackup,.zip" onChange={handleFileUpload} className="hidden" />
          </label>
          {uploadedLabel && (
            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">{uploadedLabel}</span>
          )}
          {validating && (
            <span className="text-xs text-[#0A7B9C] dark:text-[#1FBBE8]">
              {lang === 'bn' ? 'চেকসাম ও অখণ্ডতা যাচাই হচ্ছে...' : 'Validating checksums & integrity...'}
            </span>
          )}
        </div>

        {validationResult && (
          <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950/60">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {validationResult.valid ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-red-600" />
              )}
              <span>
                {validationResult.valid
                  ? lang === 'bn' ? 'ব্যাকআপ যাচাই সফল ও রিস্টোরের জন্য নিরাপদ' : 'Backup validated and compatible'
                  : lang === 'bn' ? 'ব্যাকআপ অসামঞ্জস্যপূর্ণ বা ত্রুটিপূর্ণ' : 'Backup incompatible or invalid'}
              </span>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-3">
              <div>
                <div className="text-slate-500">{lang === 'bn' ? 'ব্যবসার নাম' : 'Shop Name'}</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {validationResult.manifest.shop_name_bn}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{lang === 'bn' ? 'ফরম্যাট / স্কিমা' : 'Format / Schema'}</div>
                <div className="font-mono text-slate-900 dark:text-slate-100">
                  v{validationResult.manifest.format_version} · DB v{validationResult.manifest.schema_version} (curr v{validationResult.current_schema_version})
                </div>
              </div>
              <div>
                <div className="text-slate-500">{lang === 'bn' ? 'রেকর্ড সারসংক্ষেপ' : 'Records'}</div>
                <div className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {validationResult.table_summary.products} prod · {validationResult.table_summary.customers} cust · {validationResult.table_summary.sales} sales
                </div>
              </div>
            </div>

            {validationResult.valid && (
              <>
                <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'সতর্কতা: রিস্টোর করলে বর্তমান ব্যবসায়িক তথ্য এই ব্যাকআপ দিয়ে প্রতিস্থাপিত হবে। তবে রিস্টোর শুরুর আগে বর্তমান ডাটাবেসের একটি স্বয়ংক্রিয় সুরক্ষা ব্যাকআপ সংরক্ষণ করা হবে।'
                      : 'Warning: restoring will replace current business data. A safety snapshot of the current database will be created first, and any failure rolls back automatically.'}
                  </span>
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#0A7B9C]"
                  />
                  <span>
                    {lang === 'bn'
                      ? 'আমি বুঝেছি এবং বর্তমান ডাটা প্রতিস্থাপন করতে সম্মত আছি।'
                      : 'I understand and confirm replacing current business data with this validated backup.'}
                  </span>
                </label>
                <PrimaryButton
                  type="button"
                  disabled={!confirmChecked || restoring}
                  onClick={handleExecuteRestore}
                  className="bg-red-700 hover:bg-red-800 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {restoring
                      ? lang === 'bn' ? 'রিস্টোর হচ্ছে...' : 'Restoring...'
                      : lang === 'bn' ? 'নিশ্চিত ও রিস্টোর করুন' : 'Confirm & Restore'}
                  </span>
                </PrimaryButton>
              </>
            )}
          </div>
        )}
      </SectionCard>

      {/* Automatic Backup Settings */}
      {settings && (
        <SectionCard
          title={lang === 'bn' ? 'স্বয়ংক্রিয় স্থানীয় ব্যাকআপ ও সংরক্ষণ নীতি' : 'Automatic Local Backup & Retention'}
          subtitle={
            lang === 'bn'
              ? 'নির্ধারিত সময়ে অ্যাপ বন্ধ থাকলে পরবর্তী ওপেন করার সময় স্বয়ংক্রিয়ভাবে বকেয়া ব্যাকআপ সম্পন্ন হবে। ম্যানুয়াল ব্যাকআপ কখনোই স্বয়ংক্রিয়ভাবে মুছে ফেলা হয় না।'
              : 'Overdue scheduled backups run automatically on next launch. Retention applies ONLY to automatic backups — manual and safety backups are never auto-deleted.'
          }
        >
          <form onSubmit={handleSaveSettings} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.auto_enabled}
                onChange={(e) => setSettings({ ...settings, auto_enabled: e.target.checked })}
                className="h-4 w-4 rounded accent-[#0A7B9C]"
              />
              <span>{lang === 'bn' ? 'স্বয়ংক্রিয় ব্যাকআপ সক্রিয়' : 'Enable Auto Backup'}</span>
            </label>
            <FormField label={lang === 'bn' ? 'পুনরাবৃত্তি' : 'Frequency'}>
              <select
                value={settings.frequency}
                onChange={(e) => setSettings({ ...settings, frequency: e.target.value as 'DAILY' | 'WEEKLY' })}
                className={inputBaseClass}
              >
                <option value="DAILY">{lang === 'bn' ? 'দৈনিক (Daily)' : 'Daily'}</option>
                <option value="WEEKLY">{lang === 'bn' ? 'সাপ্তাহিক (Weekly)' : 'Weekly'}</option>
              </select>
            </FormField>
            <FormField label={lang === 'bn' ? 'সর্বোচ্চ সংরক্ষিত অটো ব্যাকআপ' : 'Max Retained Auto Backups'}>
              <input
                type="number"
                min={1}
                max={365}
                value={settings.max_retained_auto}
                onChange={(e) => setSettings({ ...settings, max_retained_auto: Number(e.target.value) || 7 })}
                className={inputBaseClass}
              />
            </FormField>
            <div className="flex items-end">
              <PrimaryButton type="submit" disabled={savingSettings} className="w-full justify-center text-xs">
                {savingSettings
                  ? lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...'
                  : lang === 'bn' ? 'সেটিংস সংরক্ষণ করুন' : 'Save Settings'}
              </PrimaryButton>
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <FormField label={lang === 'bn' ? 'ব্যাকআপ ফোল্ডার' : 'Backup Directory'}>
                <input
                  type="text"
                  value={settings.backup_directory}
                  onChange={(e) => setSettings({ ...settings, backup_directory: e.target.value })}
                  className={`${inputBaseClass} font-mono text-xs`}
                />
              </FormField>
              {settings.last_auto_backup_at && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {lang === 'bn' ? 'সর্বশেষ অটো ব্যাকআপ: ' : 'Last auto backup: '}
                  {formatDateTime(settings.last_auto_backup_at, lang, numeralFormat)} ({settings.last_backup_status})
                </p>
              )}
            </div>
          </form>
        </SectionCard>
      )}

      {/* Backup History */}
      <SectionCard title={lang === 'bn' ? 'ব্যাকআপ ইতিহাস' : 'Backup History'}>
        {backups.length === 0 ? (
          <EmptyState
            title={lang === 'bn' ? 'এখনও কোনো ব্যাকআপ নেই' : 'No backups yet'}
            description={lang === 'bn' ? 'উপর থেকে প্রথম .otsbackup ফাইল তৈরি করুন।' : 'Create your first .otsbackup archive above.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ফাইলের নাম' : 'File Name'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'আকার' : 'Size'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'তারিখ' : 'Created'}</th>
                  <th className="pb-2.5 text-right">{lang === 'bn' ? 'কার্যক্রম' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {backups.map((b) => (
                  <tr key={b.id} className="h-12">
                    <td className="pr-4">
                      <div className="font-mono font-medium text-slate-900 dark:text-slate-100">{b.file_name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{b.note}</div>
                    </td>
                    <td className="pr-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {b.backup_type || 'MANUAL'}
                    </td>
                    <td className="whitespace-nowrap pr-4 font-mono text-slate-600 tabular-nums dark:text-slate-400">
                      {formatBytes(b.file_size_bytes, numeralFormat)}
                    </td>
                    <td className="whitespace-nowrap pr-4 font-mono text-slate-500 tabular-nums dark:text-slate-400">
                      {formatDateTime(b.created_at, lang, numeralFormat)}
                    </td>
                    <td className="text-right">
                      {b.exists_on_disk ? (
                        <div className="inline-flex gap-2">
                          {b.file_name.endsWith('.otsbackup') && (
                            <SecondaryButton
                              type="button"
                              onClick={() => handleValidateExisting(b.file_name)}
                              className="px-2.5 py-1 text-xs"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>{lang === 'bn' ? 'যাচাই/রিস্টোর' : 'Validate/Restore'}</span>
                            </SecondaryButton>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const url = b.file_name.endsWith('.otsbackup')
                                ? `/api/backup-v2/${encodeURIComponent(b.file_name)}/download`
                                : `/api/backups/${encodeURIComponent(b.file_name)}/download`;
                              void downloadWithAuth(url, b.file_name);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            <span>{lang === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">{lang === 'bn' ? 'অনুপস্থিত' : 'Missing'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Integrity Diagnostics */}
      <SectionCard
        title={lang === 'bn' ? 'ডাটাবেস অখণ্ডতা ও মাইগ্রেশন' : 'Database Integrity & Migrations'}
        action={
          <SecondaryButton type="button" onClick={handleRunIntegrity} disabled={checking} className="text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{lang === 'bn' ? 'পুনরায় যাচাই' : 'Re-run Check'}</span>
          </SecondaryButton>
        }
      >
        {report && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: lang === 'bn' ? 'অখণ্ডতা অবস্থা' : 'Integrity', val: report.integrity_ok ? 'OK' : 'ERROR', sub: `${report.foreign_key_violations} FK violations` },
                { label: lang === 'bn' ? 'জার্নাল মোড' : 'Journal', val: report.journal_mode, sub: report.synchronous_mode },
                { label: lang === 'bn' ? 'ফাইলের আকার' : 'Size', val: formatBytes(report.db_size_bytes, numeralFormat), sub: report.db_file_name },
                { label: lang === 'bn' ? 'মাইগ্রেশন' : 'Migrations', val: formatInteger(report.migrations.length, numeralFormat), sub: `${report.triggers.length} triggers` },
              ].map((i) => (
                <div key={i.label} className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="text-xs text-slate-500">{i.label}</div>
                  <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums dark:text-slate-100">{i.val}</div>
                  <div className="text-[11px] text-slate-500">{i.sub}</div>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
              <span>{report.money_storage} · {report.quantity_storage}</span>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
