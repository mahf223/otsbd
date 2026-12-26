import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Palette,
  Printer,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  User as UserIcon,
} from 'lucide-react';
import { BusinessLogoUploader } from '../../components/ui/BusinessLogoUploader';
import {
  AlertBanner,
  BrandLogo,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { toLocalDigits } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { phase6Api, type SystemSettings } from '../../lib/phase6-api';
import { phase7Api, type DesktopDiagnostics, type UpdateVerificationResult } from '../../lib/phase7-api';
import type { Language, NumeralFormat } from '../../types/app';

export const SystemSettingsModule: React.FC<{
  lang: Language;
  numeralFormat: NumeralFormat;
}> = ({ lang, numeralFormat }) => {
  const {
    user,
    authStatus,
    logoVersion,
    bumpLogoVersion,
    hasPermission,
    recovery,
    requestReauth,
    refreshMe,
    refreshAuthStatus,
  } = useAuth();
  const [tab, setTab] = useState<'general' | 'security' | 'account' | 'about'>('security');
  const [diagnostics, setDiagnostics] = useState<DesktopDiagnostics | null>(null);
  const [updateVersion, setUpdateVersion] = useState('');
  const [updateSchema, setUpdateSchema] = useState('6');
  const [updateSha, setUpdateSha] = useState('');
  const [updateExpectedSha, setUpdateExpectedSha] = useState('');
  const [updateResult, setUpdateResult] = useState<UpdateVerificationResult | null>(null);
  const [verifyingUpdate, setVerifyingUpdate] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Change own password
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confPwd, setConfPwd] = useState('');

  // Recovery codes regeneration
  const [freshCodes, setFreshCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);

  // Logo state synced via AuthContext (logoVersion + authStatus.has_logo)

  const canEditSecurity = hasPermission('settings.security');
  const canEditBusiness = hasPermission('settings.edit');

  const loadSettings = useCallback(async () => {
    try {
      const s = await phase6Api.getSystemSettings();
      setSettings(s);
    } catch {
      // User may only have personal account access
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (patch: Parameters<typeof phase6Api.updateSystemSettings>[0]) => {
    setSaving(true);
    setMessage(null);
    try {
      const updated = await phase6Api.updateSystemSettings(patch);
      setSettings(updated);
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'সিস্টেম সেটিংস সংরক্ষিত হয়েছে।' : 'System settings saved.',
      });
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'REAUTH_REQUIRED') {
        setSaving(false);
        const ok = await requestReauth();
        if (ok) await handleSaveSettings(patch);
        return;
      }
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Save failed';
      setMessage({ type: 'error', text });
    } finally {
      setSaving(false);
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!currPwd || !newPwd || newPwd !== confPwd) {
      setMessage({
        type: 'error',
        text: lang === 'bn' ? 'সঠিক বর্তমান ও মিলানো নতুন পাসওয়ার্ড লিখুন।' : 'Enter current and matching new passwords.',
      });
      return;
    }
    try {
      await phase6Api.changePassword({
        current_password: currPwd,
        new_password: newPwd,
        confirm_password: confPwd,
      });
      setCurrPwd('');
      setNewPwd('');
      setConfPwd('');
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'আপনার পাসওয়ার্ড পরিবর্তিত হয়েছে।' : 'Your password has been updated.',
      });
    } catch (err) {
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed';
      setMessage({ type: 'error', text });
    }
  };

  const handleRegenerateCodes = async () => {
    setMessage(null);
    try {
      const res = await phase6Api.regenerateRecoveryCodes();
      setFreshCodes(res.recovery_codes);
      await refreshMe();
      setMessage({
        type: 'success',
        text: lang === 'bn' ? 'নতুন ৮টি রিকভারি কোড তৈরি হয়েছে। পূর্বের কোডগুলো বাতিল করা হয়েছে।' : '8 new recovery codes generated. Previous codes are invalidated.',
      });
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'REAUTH_REQUIRED') {
        const ok = await requestReauth();
        if (ok) await handleRegenerateCodes();
        return;
      }
      const text = err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Failed';
      setMessage({ type: 'error', text });
    }
  };

  return (
    <div className="space-y-6">
      {message && <AlertBanner variant={message.type} message={message.text} />}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'security', bn: 'নিরাপত্তা নীতি', en: 'Security Policy', icon: Lock },
          { id: 'general', bn: 'সাধারণ ও লোগো', en: 'General & Logo', icon: Sliders },
          { id: 'account', bn: 'আমার অ্যাকাউন্ট', en: 'My Account', icon: UserIcon },
          { id: 'about', bn: 'সফটওয়্যার তথ্য', en: 'About OTS', icon: Palette },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                tab === t.id
                  ? 'bg-[#0A7B9C] text-white dark:bg-[#1FBBE8] dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? t.bn : t.en}</span>
            </button>
          );
        })}
      </div>

      {tab === 'security' && settings && (
        <SectionCard
          title={lang === 'bn' ? 'নিরাপত্তা ও সেশন নীতি' : 'Security & Session Policy'}
          subtitle={
            lang === 'bn'
              ? 'পরিবর্তন সংরক্ষণ করতে পুনরায় পাসওয়ার্ড যাচাই প্রয়োজন হবে।'
              : 'Modifying security parameters requires administrator re-authentication.'
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {lang === 'bn' ? 'সর্বনিম্ন পাসওয়ার্ড দৈর্ঘ্য' : 'Min Password Length'}
              </label>
              <input
                type="number"
                min={6}
                max={64}
                disabled={!canEditSecurity}
                value={settings.min_password_length}
                onChange={(e) => setSettings({ ...settings, min_password_length: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {lang === 'bn' ? 'সর্বোচ্চ ব্যর্থ লগইন চেষ্টা' : 'Max Failed Attempts'}
              </label>
              <input
                type="number"
                min={3}
                max={20}
                disabled={!canEditSecurity}
                value={settings.max_failed_attempts}
                onChange={(e) => setSettings({ ...settings, max_failed_attempts: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {lang === 'bn' ? 'লকআউট সময় (মিনিট)' : 'Lockout Duration (min)'}
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                disabled={!canEditSecurity}
                value={settings.lockout_duration_minutes}
                onChange={(e) => setSettings({ ...settings, lockout_duration_minutes: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {lang === 'bn' ? 'অটো-লক নিষ্ক্রিয় সময় (মিনিট)' : 'Auto-Lock Idle Timeout (min)'}
              </label>
              <input
                type="number"
                min={5}
                max={1440}
                disabled={!canEditSecurity}
                value={settings.session_timeout_minutes}
                onChange={(e) => setSettings({ ...settings, session_timeout_minutes: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {lang === 'bn' ? 'সর্বোচ্চ সেশন মেয়াদ (ঘণ্টা)' : 'Max Session Hours'}
              </label>
              <input
                type="number"
                min={1}
                max={168}
                disabled={!canEditSecurity}
                value={settings.session_max_hours}
                onChange={(e) => setSettings({ ...settings, session_max_hours: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {lang === 'bn' ? 'ক্যাশিয়ার সর্বোচ্চ ছাড় (%)' : 'Max Cashier Discount (%)'}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                disabled={!canEditSecurity}
                value={settings.max_cashier_discount_bps / 100}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    max_cashier_discount_bps: Math.round(Number(e.target.value) * 100),
                  })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <label className="mt-4 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              disabled={!canEditSecurity}
              checked={settings.auto_lock_enabled === 1}
              onChange={(e) => setSettings({ ...settings, auto_lock_enabled: e.target.checked ? 1 : 0 })}
            />
            <span>
              {lang === 'bn'
                ? 'নিষ্ক্রিয় থাকলে স্বয়ংক্রিয়ভাবে স্ক্রিন লক করুন'
                : 'Enable automatic screen lock on inactivity'}
            </span>
          </label>

          {canEditSecurity && (
            <div className="mt-5 flex justify-end">
              <PrimaryButton
                type="button"
                disabled={saving}
                onClick={() =>
                  void handleSaveSettings({
                    min_password_length: settings.min_password_length,
                    max_failed_attempts: settings.max_failed_attempts,
                    lockout_duration_minutes: settings.lockout_duration_minutes,
                    session_timeout_minutes: settings.session_timeout_minutes,
                    session_max_hours: settings.session_max_hours,
                    auto_lock_enabled: settings.auto_lock_enabled === 1,
                    max_cashier_discount_bps: settings.max_cashier_discount_bps,
                  })
                }
              >
                <Save className="h-4 w-4" />
                <span>{lang === 'bn' ? 'নিরাপত্তা নীতি সংরক্ষণ' : 'Save Security Policy'}</span>
              </PrimaryButton>
            </div>
          )}
        </SectionCard>
      )}

      {tab === 'general' && settings && (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title={lang === 'bn' ? 'তারিখ ও প্রদর্শন ফরম্যাট' : 'Date & Display Formats'}>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'তারিখ ফরম্যাট' : 'Date Format'}</label>
                <select
                  value={settings.date_format}
                  disabled={!canEditSecurity}
                  onChange={(e) => setSettings({ ...settings, date_format: e.target.value as SystemSettings['date_format'] })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  <option value="DD-MMM-YYYY">DD-MMM-YYYY</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'সময় ফরম্যাট' : 'Time Format'}</label>
                <select
                  value={settings.time_format}
                  disabled={!canEditSecurity}
                  onChange={(e) => setSettings({ ...settings, time_format: e.target.value as SystemSettings['time_format'] })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="12H">12 Hour (AM/PM)</option>
                  <option value="24H">24 Hour</option>
                </select>
              </div>
              <div className="space-y-2 pt-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEditSecurity}
                    checked={settings.show_logo_on_invoice === 1}
                    onChange={(e) => setSettings({ ...settings, show_logo_on_invoice: e.target.checked ? 1 : 0 })}
                  />
                  <span>{lang === 'bn' ? 'চালানে লোগো প্রদর্শন করুন' : 'Show logo on invoices'}</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEditSecurity}
                    checked={settings.show_contact_on_invoice === 1}
                    onChange={(e) => setSettings({ ...settings, show_contact_on_invoice: e.target.checked ? 1 : 0 })}
                  />
                  <span>{lang === 'bn' ? 'চালানে যোগাযোগের তথ্য দেখান' : 'Show contact details on invoices'}</span>
                </label>
              </div>
              {canEditSecurity && (
                <div className="pt-2">
                  <PrimaryButton
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void handleSaveSettings({
                        date_format: settings.date_format,
                        time_format: settings.time_format,
                        show_logo_on_invoice: settings.show_logo_on_invoice === 1,
                        show_contact_on_invoice: settings.show_contact_on_invoice === 1,
                      })
                    }
                  >
                    <Save className="h-4 w-4" />
                    <span>{lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save'}</span>
                  </PrimaryButton>
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard title={lang === 'bn' ? 'ব্যবসার লোগো (স্থানীয়)' : 'Business Logo (Local)'}>
            <BusinessLogoUploader
              lang={lang}
              hasServerLogo={Boolean(authStatus?.has_logo || settings.business_logo_path)}
              logoVersion={logoVersion}
              disabled={!canEditBusiness}
              onFileSelected={async (base64) => {
                try {
                  await phase6Api.uploadBusinessLogo(base64);
                  bumpLogoVersion();
                  await refreshAuthStatus();
                  await loadSettings();
                  setMessage({
                    type: 'success',
                    text: lang === 'bn' ? 'ব্যবসার লোগো সফলভাবে আপলোড হয়েছে।' : 'Business logo updated.',
                  });
                } catch (err) {
                  const text =
                    err instanceof ClientApiError
                      ? lang === 'bn'
                        ? err.payload.message_bn
                        : err.payload.message_en
                      : lang === 'bn'
                        ? 'আপলোড ব্যর্থ হয়েছে।'
                        : 'Upload failed';
                  throw new Error(text);
                }
              }}
              onRemove={async () => {
                await phase6Api.removeBusinessLogo();
                bumpLogoVersion();
                await refreshAuthStatus();
                await loadSettings();
                setMessage({
                  type: 'success',
                  text: lang === 'bn' ? 'ব্যবসার লোগো সরিয়ে ফেলা হয়েছে।' : 'Business logo removed.',
                });
              }}
            />
          </SectionCard>
        </div>
      )}

      {tab === 'account' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title={lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password'}>
            <form onSubmit={handleChangeOwnPassword} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'বর্তমান পাসওয়ার্ড' : 'Current Password'}</label>
                <input
                  type="password"
                  value={currPwd}
                  onChange={(e) => setCurrPwd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New Password'}</label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">{lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}</label>
                <input
                  type="password"
                  value={confPwd}
                  onChange={(e) => setConfPwd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <PrimaryButton type="submit">
                <KeyRound className="h-4 w-4" />
                <span>{lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন করুন' : 'Update Password'}</span>
              </PrimaryButton>
            </form>
          </SectionCard>

          <SectionCard
            title={lang === 'bn' ? 'অফলাইন রিকভারি কোড' : 'Offline Recovery Codes'}
            subtitle={
              lang === 'bn'
                ? `অব্যবহৃত কোড বাকি: ${toLocalDigits(recovery?.remaining ?? 0, numeralFormat)}`
                : `Unused codes remaining: ${recovery?.remaining ?? 0}`
            }
          >
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {lang === 'bn'
                ? 'ইন্টারনেট বা ইমেইল ছাড়াই পাসওয়ার্ড পুনরুদ্ধার করতে একক-ব্যবহারযোগ্য রিকভারি কোড ব্যবহৃত হয়। নতুন কোড তৈরি করলে পুরোনো সব কোড বাতিল হবে।'
                : 'Single-use recovery codes allow offline password recovery. Generating new codes invalidates all previous codes.'}
            </p>
            <div className="mt-4">
              <SecondaryButton type="button" onClick={() => void handleRegenerateCodes()}>
                <RefreshCw className="h-4 w-4" />
                <span>{lang === 'bn' ? 'নতুন রিকভারি কোড তৈরি করুন' : 'Regenerate Recovery Codes'}</span>
              </SecondaryButton>
            </div>
            {freshCodes && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
                <div className="grid grid-cols-2 gap-2">
                  {freshCodes.map((c) => (
                    <div key={c} className="rounded bg-white px-2.5 py-1.5 text-center font-mono text-xs font-semibold dark:bg-slate-900">
                      {c}
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2 ots-no-print">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(freshCodes.join('\n')).catch(() => {});
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs cursor-pointer dark:bg-slate-900"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs cursor-pointer dark:bg-slate-900"
                  >
                    <Printer className="h-3 w-3" />
                    <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                  </button>
                </div>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {tab === 'about' && (
        <div className="space-y-5">
          <SectionCard title={lang === 'bn' ? 'OTS Business Desk সম্পর্কে' : 'About OTS Business Desk'}>
            <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
              <div className="flex items-center gap-3">
                <BrandLogo size={44} />
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                    <ShieldCheck className="h-4 w-4 text-[#0A7B9C] dark:text-[#1FBBE8]" />
                    <span>OTS Business Desk — Retail Edition v1.0.0 (Phase 7)</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0A7B9C] dark:text-[#1FBBE8]">
                    অর্গানিক ট্রাফিক সলিউশন বিডি
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    আপনার ব্যবসা সমস্যা সমাধান করে আপনার ব্যবসাকে বৃদ্ধি করতে আমরা কাজ করি।
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'bn'
                  ? 'অর্গানিক ট্রাফিক সলিউশন বিডি কর্তৃক নির্মিত সম্পূর্ণ অফলাইন ব্যবসায়িক ব্যবস্থাপনা সফটওয়্যার। আনইনস্টল বা আপগ্রেডের সময় আপনার ব্যবসায়িক ডাটাবেস ও ব্যাকআপ নিরাপদভাবে সংরক্ষিত থাকে।'
                  : 'Fully offline local business management software developed by Organic Traffic Solution BD (অর্গানিক ট্রাফিক সলিউশন বিডি). Uninstalling or upgrading preserves your business database and backups safely.'}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <SecondaryButton
                  type="button"
                  onClick={async () => {
                    try {
                      const d = await phase7Api.getDiagnostics();
                      setDiagnostics(d);
                    } catch {
                      // Non-fatal
                    }
                  }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'সিস্টেম ডায়াগনস্টিকস লোড করুন' : 'Load System Diagnostics'}</span>
                </SecondaryButton>
              </div>

              {diagnostics && (
                <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950">
                  <div>
                    <div className="text-slate-500">{lang === 'bn' ? 'অ্যাপ সংস্করণ' : 'App Version'}</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      v{diagnostics.release.version} (P{diagnostics.release.phase})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === 'bn' ? 'স্কিমা / ইন্টিগ্রিটি' : 'Schema / Integrity'}</div>
                    <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      v{diagnostics.database.schema_version} · {diagnostics.database.integrity_status}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === 'bn' ? 'ডাটাবেস আকার' : 'Database Size'}</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {(diagnostics.database.file_size_bytes / 1024).toFixed(1)} KB ({diagnostics.database.journal_mode})
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">{lang === 'bn' ? 'ব্যাকআপ ফাইল' : 'Backups'}</div>
                    <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {diagnostics.backups.file_count} ({(diagnostics.backups.total_size_bytes / 1024).toFixed(1)} KB)
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                <div>
                  <strong>{lang === 'bn' ? 'বর্তমান ব্যবহারকারী:' : 'Signed in as:'}</strong>{' '}
                  {user?.full_name} ({user?.username}) — {lang === 'bn' ? user?.role_name_bn : user?.role_name_en}
                </div>
                <div className="mt-1 text-slate-500">
                  {lang === 'bn'
                    ? 'নিরাপত্তা নোট: পাসওয়ার্ড অথেনটিকেশন অ্যাপ্লিকেশনের প্রবেশ সুরক্ষিত করে; স্থানীয় SQLite ফাইল স্বয়ংক্রিয়ভাবে এনক্রিপ্টেড নয়। নিয়মিত নিরাপদ স্থানে ব্যাকআপ সংরক্ষণ করুন।'
                    : 'Security note: Password authentication protects app access; the local SQLite database file is not encrypted by default. Keep regular backups in a safe location.'}
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title={lang === 'bn' ? 'অফলাইন আপডেট যাচাইকরণ' : 'Offline Update Verification'}
            subtitle={
              lang === 'bn'
                ? 'USB বা ম্যানুয়ালি সংগৃহীত আপডেট ইনস্টলারের সংস্করণ ও SHA-256 চেকসাম ইনস্টল করার আগে যাচাই করুন'
                : 'Verify version compatibility and SHA-256 checksum of an offline update installer before installing'
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'নতুন সংস্করণ (যেমন 1.1.0)' : 'Candidate Version (e.g. 1.1.0)'}
                </span>
                <input
                  type="text"
                  value={updateVersion}
                  onChange={(e) => setUpdateVersion(e.target.value)}
                  placeholder="1.1.0"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'টার্গেট ডাটাবেস স্কিমা সংস্করণ' : 'Target Schema Version'}
                </span>
                <input
                  type="number"
                  min={1}
                  value={updateSchema}
                  onChange={(e) => setUpdateSchema(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ইনস্টলার ফাইলের SHA-256 চেকসাম' : 'Installer File SHA-256 Checksum'}
                </span>
                <input
                  type="text"
                  value={updateSha}
                  onChange={(e) => setUpdateSha(e.target.value)}
                  placeholder="64-character hex SHA-256"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="block text-xs sm:col-span-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'অফিশিয়াল checksums.sha256 থেকে প্রত্যাশিত মান (ঐচ্ছিক)' : 'Expected SHA-256 from official checksums.sha256 (optional)'}
                </span>
                <input
                  type="text"
                  value={updateExpectedSha}
                  onChange={(e) => setUpdateExpectedSha(e.target.value)}
                  placeholder="64-character hex SHA-256"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <PrimaryButton
                type="button"
                disabled={verifyingUpdate || !updateVersion.trim() || !updateSha.trim()}
                onClick={async () => {
                  setVerifyingUpdate(true);
                  setUpdateResult(null);
                  try {
                    const res = await phase7Api.verifyUpdate({
                      app_identifier: 'com.organictrafficsolution.otsbusinessdesk',
                      version: updateVersion.trim(),
                      target_schema_version: Number.parseInt(updateSchema, 10) || 6,
                      sha256: updateSha.trim(),
                      expected_sha256: updateExpectedSha.trim() || undefined,
                    });
                    setUpdateResult(res);
                  } catch (err) {
                    setUpdateResult({
                      valid: false,
                      can_upgrade: false,
                      current_version: '1.0.0',
                      candidate_version: updateVersion.trim(),
                      current_schema_version: 6,
                      target_schema_version: Number.parseInt(updateSchema, 10) || 6,
                      migration_required: false,
                      checksum_verified: false,
                      signature_status: 'unsigned_manual_checksum',
                      issues_bn: [err instanceof Error ? err.message : 'যাচাই করা যায়নি।'],
                      issues_en: [err instanceof Error ? err.message : 'Verification failed.'],
                    });
                  } finally {
                    setVerifyingUpdate(false);
                  }
                }}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{lang === 'bn' ? 'আপডেট যাচাই করুন' : 'Verify Update Package'}</span>
              </PrimaryButton>
            </div>
            {updateResult && (
              <div className="mt-4">
                <AlertBanner
                  variant={updateResult.can_upgrade ? 'success' : updateResult.valid ? 'info' : 'error'}
                  title={
                    updateResult.can_upgrade
                      ? lang === 'bn'
                        ? `আপগ্রেডের জন্য সামঞ্জস্যপূর্ণ: v${updateResult.current_version} → v${updateResult.candidate_version}`
                        : `Compatible for upgrade: v${updateResult.current_version} → v${updateResult.candidate_version}`
                      : lang === 'bn'
                        ? 'আপডেট প্যাকেজে সতর্কতা বা অসামঞ্জস্য পাওয়া গেছে'
                        : 'Update package validation failed'
                  }
                  message={
                    updateResult.issues_bn.length > 0
                      ? (lang === 'bn' ? updateResult.issues_bn : updateResult.issues_en).join(' · ')
                      : lang === 'bn'
                        ? `চেকসাম ফরম্যাট সঠিক${updateResult.checksum_verified ? ' এবং প্রত্যাশিত মানের সাথে মিলেছে' : ''}। ইনস্টল করার আগে অবশ্যই একটি ম্যানুয়াল ব্যাকআপ নিন।`
                        : `Checksum format valid${updateResult.checksum_verified ? ' and matches expected hash' : ''}. Always create a manual backup before running the installer.`
                  }
                />
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
};
