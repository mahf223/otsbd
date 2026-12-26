import React, { useEffect, useMemo, useState } from 'react';
import { Save, Search } from 'lucide-react';
import { BusinessLogoUploader } from '../../components/ui/BusinessLogoUploader';
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  FormField,
  inputBaseClass,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import {
  BD_DISTRICTS,
  BUSINESS_TYPE_LABELS,
  DOC_TYPE_LABELS,
  formatDateTime,
  MONTHS_BN,
  MONTHS_EN,
} from '../../i18n/translations';
import { api, ClientApiError } from '../../lib/api';
import { phase6Api } from '../../lib/phase6-api';
import { BillingSettingsTab } from './BillingSettingsTab';
import type {
  AuditLogRow,
  BusinessProfile,
  BusinessType,
  DocumentSequence,
  Language,
  NumeralFormat,
  ThemeMode,
} from '../../types/app';

type SettingsTab = 'profile' | 'billing' | 'preferences' | 'sequences' | 'audit';

export function SettingsModule({
  profile,
  sequences,
  lang,
  onProfileUpdated,
  onSequencesUpdated,
}: {
  profile: BusinessProfile;
  sequences: DocumentSequence[];
  lang: Language;
  onProfileUpdated: (p: BusinessProfile) => void;
  onSequencesUpdated: (s: DocumentSequence[]) => void;
}) {
  const { authStatus, logoVersion, bumpLogoVersion, refreshAuthStatus, hasPermission } = useAuth();
  const canEditBusiness = hasPermission('settings.edit');
  const nf = profile.numeral_format;
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(
    null
  );

  // Profile form state
  const [shopNameBn, setShopNameBn] = useState(profile.shop_name_bn);
  const [shopNameEn, setShopNameEn] = useState(profile.shop_name_en);
  const [businessType, setBusinessType] = useState<BusinessType>(profile.business_type);
  const [ownerName, setOwnerName] = useState(profile.owner_name);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [address, setAddress] = useState(profile.address);
  const [district, setDistrict] = useState(profile.district);
  const [tradeLicense, setTradeLicense] = useState(profile.trade_license);
  const [binNumber, setBinNumber] = useState(profile.bin_number);
  const [footerBn, setFooterBn] = useState(profile.receipt_footer_bn);
  const [footerEn, setFooterEn] = useState(profile.receipt_footer_en);
  const [fiscalMonth, setFiscalMonth] = useState(profile.fiscal_year_start_month);

  // Sequence editing state
  const [seqDraft, setSeqDraft] = useState<DocumentSequence | null>(null);
  const [confirmSeq, setConfirmSeq] = useState(false);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');

  useEffect(() => {
    if (tab !== 'audit') return;
    setAuditLoading(true);
    api
      .getAuditLogs(100)
      .then(setAuditLogs)
      .catch(() =>
        setFeedback({
          type: 'error',
          msg: lang === 'bn' ? 'অডিট লগ লোড করা যায়নি।' : 'Failed to load audit logs.',
        })
      )
      .finally(() => setAuditLoading(false));
  }, [tab, lang]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (a) =>
        a.summary_bn.toLowerCase().includes(q) ||
        a.summary_en.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q) ||
        a.actor_name.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const updated = await api.updateProfile({
        shop_name_bn: shopNameBn,
        shop_name_en: shopNameEn,
        business_type: businessType,
        owner_name: ownerName,
        phone,
        email,
        address,
        district,
        trade_license: tradeLicense,
        bin_number: binNumber,
        receipt_footer_bn: footerBn,
        receipt_footer_en: footerEn,
        fiscal_year_start_month: fiscalMonth,
      });
      onProfileUpdated(updated);
      setFeedback({
        type: 'success',
        msg:
          lang === 'bn'
            ? 'ব্যবসার তথ্য সফলভাবে সংরক্ষণ করা হয়েছে।'
            : 'Business profile saved successfully.',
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
              ? 'তথ্য সংরক্ষণ করা যায়নি।'
              : 'Could not save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPref = async (patch: {
    default_language?: Language;
    numeral_format?: NumeralFormat;
    theme?: ThemeMode;
  }) => {
    setFeedback(null);
    try {
      const updated = await api.updatePreferences(patch);
      onProfileUpdated(updated);
      setFeedback({
        type: 'success',
        msg:
          updated.default_language === 'bn'
            ? 'পছন্দসমূহ সংরক্ষিত হয়েছে।'
            : 'Preferences updated.',
      });
    } catch {
      setFeedback({
        type: 'error',
        msg:
          lang === 'bn' ? 'পছন্দ সংরক্ষণ করা যায়নি।' : 'Failed to update preferences.',
      });
    }
  };

  const handleConfirmSequence = async () => {
    if (!seqDraft) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updatedList = await api.updateSequence({
        doc_type: seqDraft.doc_type,
        prefix: seqDraft.prefix.toUpperCase(),
        padding: seqDraft.padding,
        include_year: seqDraft.include_year === 1,
      });
      onSequencesUpdated(updatedList);
      setSeqDraft(null);
      setConfirmSeq(false);
      setFeedback({
        type: 'success',
        msg:
          lang === 'bn'
            ? 'নম্বর সিরিজ হালনাগাদ করা হয়েছে।'
            : 'Document sequence updated successfully.',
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
              ? 'নম্বর সিরিজ হালনাগাদ ব্যর্থ হয়েছে।'
              : 'Failed to update document sequence.',
      });
      setConfirmSeq(false);
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; bn: string; en: string }> = [
    { id: 'profile', bn: 'দোকানের তথ্য', en: 'Business Profile' },
    { id: 'billing', bn: 'POS, কর ও চালান', en: 'Billing & Tax' },
    { id: 'preferences', bn: 'ভাষা ও থিম', en: 'Language & Theme' },
    { id: 'sequences', bn: 'নম্বর সিরিজ', en: 'Document Series' },
    { id: 'audit', bn: 'অডিট ইতিহাস', en: 'Audit History' },
  ];

  return (
    <div className="space-y-6">
      {/* Segmented tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setFeedback(null);
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? t.bn : t.en}
          </button>
        ))}
      </div>

      {feedback && (
        <AlertBanner
          variant={feedback.type}
          message={feedback.msg}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {tab === 'profile' && (
        <SectionCard
          title={lang === 'bn' ? 'দোকান ও ব্যবসার বিস্তারিত' : 'Business Details'}
          subtitle={
            lang === 'bn'
              ? 'সব পরিবর্তন অডিট ইতিহাসে সংরক্ষিত হয়।'
              : 'All updates are recorded in the immutable audit log.'
          }
        >
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <BusinessLogoUploader
              lang={lang}
              hasServerLogo={Boolean(authStatus?.has_logo)}
              logoVersion={logoVersion}
              disabled={!canEditBusiness}
              onFileSelected={async (base64) => {
                try {
                  await phase6Api.uploadBusinessLogo(base64);
                  bumpLogoVersion();
                  await refreshAuthStatus();
                  setFeedback({
                    type: 'success',
                    msg:
                      lang === 'bn'
                        ? 'আপনার দোকানের লোগো সফলভাবে সংরক্ষিত হয়েছে।'
                        : 'Your business logo has been saved.',
                  });
                } catch (err) {
                  const msg =
                    err instanceof ClientApiError
                      ? lang === 'bn'
                        ? err.payload.message_bn
                        : err.payload.message_en
                      : lang === 'bn'
                        ? 'লোগো আপলোড করা যায়নি।'
                        : 'Failed to upload logo.';
                  throw new Error(msg);
                }
              }}
              onRemove={async () => {
                await phase6Api.removeBusinessLogo();
                bumpLogoVersion();
                await refreshAuthStatus();
                setFeedback({
                  type: 'success',
                  msg:
                    lang === 'bn'
                      ? 'ব্যবসার লোগো সরিয়ে ফেলা হয়েছে।'
                      : 'Business logo removed.',
                });
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={lang === 'bn' ? 'দোকানের নাম (বাংলা)' : 'Shop Name (Bengali)'} required>
                <input
                  type="text"
                  required
                  value={shopNameBn}
                  onChange={(e) => setShopNameBn(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'দোকানের নাম (ইংরেজি)' : 'Shop Name (English)'}>
                <input
                  type="text"
                  value={shopNameEn}
                  onChange={(e) => setShopNameEn(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'ব্যবসার ধরন' : 'Business Type'}>
                <select
                  value={businessType}
                  onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                  className={inputBaseClass}
                >
                  {(['RETAIL', 'WHOLESALE', 'RETAIL_WHOLESALE'] as const).map((t) => (
                    <option key={t} value={t}>
                      {lang === 'bn' ? BUSINESS_TYPE_LABELS[t].bn : BUSINESS_TYPE_LABELS[t].en}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'মালিকের নাম' : 'Owner Name'} required>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone'} required>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`${inputBaseClass} tabular-nums`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'ইমেইল' : 'Email'}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'জেলা' : 'District'}>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={inputBaseClass}
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'অর্থবছর শুরু' : 'Fiscal Year Start'}>
                <select
                  value={fiscalMonth}
                  onChange={(e) => setFiscalMonth(Number(e.target.value))}
                  className={inputBaseClass}
                >
                  {(lang === 'bn' ? MONTHS_BN : MONTHS_EN).map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'ট্রেড লাইসেন্স' : 'Trade License'}>
                <input
                  type="text"
                  value={tradeLicense}
                  onChange={(e) => setTradeLicense(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'বিন / ভ্যাট নম্বর (ঐচ্ছিক)' : 'BIN / VAT No.'}>
                <input
                  type="text"
                  value={binNumber}
                  onChange={(e) => setBinNumber(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
            </div>

            <FormField label={lang === 'bn' ? 'ঠিকানা' : 'Address'} required>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputBaseClass}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={lang === 'bn' ? 'রসিদ ফুটার (বাংলা)' : 'Receipt Footer (Bengali)'}>
                <input
                  type="text"
                  value={footerBn}
                  onChange={(e) => setFooterBn(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'রসিদ ফুটার (ইংরেজি)' : 'Receipt Footer (English)'}>
                <input
                  type="text"
                  value={footerEn}
                  onChange={(e) => setFooterEn(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
              <PrimaryButton type="submit" disabled={saving}>
                <Save className="h-4 w-4" />
                <span>
                  {saving
                    ? lang === 'bn'
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : lang === 'bn'
                      ? 'পরিবর্তন সংরক্ষণ করুন'
                      : 'Save Changes'}
                </span>
              </PrimaryButton>
            </div>
          </form>
        </SectionCard>
      )}

      {tab === 'billing' && <BillingSettingsTab lang={lang} />}

      {tab === 'preferences' && (
        <SectionCard
          title={lang === 'bn' ? 'ভাষা, সংখ্যা ও থিম' : 'Language, Numerals & Theme'}
          subtitle={
            lang === 'bn'
              ? 'পরিবর্তন সাথে সাথে প্রয়োগ ও সংরক্ষিত হয়।'
              : 'Changes apply immediately and persist in SQLite.'
          }
        >
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="space-y-2">
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ইন্টারফেস ভাষা' : 'Interface Language'}
              </div>
              <div className="flex flex-col gap-2">
                {(
                  [
                    { id: 'bn', label: 'বাংলা (ডিফল্ট)' },
                    { id: 'en', label: 'English (Secondary)' },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleQuickPref({ default_language: o.id })}
                    className={`rounded-lg border px-4 py-2.5 text-left text-sm font-medium cursor-pointer transition-colors ${
                      profile.default_language === o.id
                        ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:text-[#66d7f5]'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'সংখ্যার ফরম্যাট' : 'Numeral Format'}
              </div>
              <div className="flex flex-col gap-2">
                {(
                  [
                    { id: 'bn', label: 'বাংলা (৳১২,৫০০.০০)' },
                    { id: 'en', label: 'English (৳12,500.00)' },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleQuickPref({ numeral_format: o.id })}
                    className={`rounded-lg border px-4 py-2.5 text-left text-sm font-medium cursor-pointer transition-colors tabular-nums ${
                      profile.numeral_format === o.id
                        ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:text-[#66d7f5]'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ডিসপ্লে থিম' : 'Display Theme'}
              </div>
              <div className="flex flex-col gap-2">
                {(
                  [
                    { id: 'light', label: lang === 'bn' ? 'লাইট থিম' : 'Light Mode' },
                    { id: 'dark', label: lang === 'bn' ? 'ডার্ক থিম' : 'Dark Mode' },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => handleQuickPref({ theme: o.id })}
                    className={`rounded-lg border px-4 py-2.5 text-left text-sm font-medium cursor-pointer transition-colors ${
                      profile.theme === o.id
                        ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:text-[#66d7f5]'
                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SectionCard>
      )}

      {tab === 'sequences' && (
        <SectionCard
          title={lang === 'bn' ? 'ডকুমেন্ট নম্বর সিরিজ' : 'Document Number Series'}
          subtitle={
            lang === 'bn'
              ? 'প্রিফিক্স বা ডিজিট সংখ্যা পরিবর্তন করতে সারিতে ক্লিক করুন।'
              : 'Edit prefix, zero-padding length, and year inclusion for any document type.'
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'নথির ধরন' : 'Type'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'প্রিফিক্স' : 'Prefix'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'বছর যুক্ত' : 'Include Year'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'পরবর্তী নমুনা' : 'Next Preview'}</th>
                  <th className="pb-2.5 text-right">{lang === 'bn' ? 'পদক্ষেপ' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sequences.map((s) => (
                  <tr key={s.doc_type} className="h-12">
                    <td className="pr-4 font-medium text-slate-800 dark:text-slate-200">
                      {lang === 'bn'
                        ? DOC_TYPE_LABELS[s.doc_type].bn
                        : DOC_TYPE_LABELS[s.doc_type].en}
                    </td>
                    <td className="pr-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {s.prefix}
                    </td>
                    <td className="pr-4 text-xs text-slate-600 dark:text-slate-400">
                      {s.include_year === 1
                        ? lang === 'bn'
                          ? 'হ্যাঁ'
                          : 'Yes'
                        : lang === 'bn'
                          ? 'না'
                          : 'No'}
                    </td>
                    <td className="pr-4 font-mono text-xs font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {s.next_preview}
                    </td>
                    <td className="text-right">
                      <SecondaryButton
                        type="button"
                        onClick={() => setSeqDraft({ ...s })}
                        className="px-3 py-1 text-xs"
                      >
                        {lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                      </SecondaryButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {seqDraft && (
            <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
              <div className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'bn'
                  ? DOC_TYPE_LABELS[seqDraft.doc_type].bn
                  : DOC_TYPE_LABELS[seqDraft.doc_type].en}
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label={lang === 'bn' ? 'প্রিফিক্স' : 'Prefix'}>
                  <input
                    type="text"
                    value={seqDraft.prefix}
                    onChange={(e) =>
                      setSeqDraft({ ...seqDraft, prefix: e.target.value.toUpperCase() })
                    }
                    className={`${inputBaseClass} font-mono uppercase`}
                  />
                </FormField>
                <FormField label={lang === 'bn' ? 'সংখ্যা দৈর্ঘ্য (প্যাডিং)' : 'Zero Padding'}>
                  <input
                    type="number"
                    min={3}
                    max={10}
                    value={seqDraft.padding}
                    onChange={(e) =>
                      setSeqDraft({
                        ...seqDraft,
                        padding: Math.min(10, Math.max(3, Number(e.target.value) || 5)),
                      })
                    }
                    className={`${inputBaseClass} tabular-nums`}
                  />
                </FormField>
                <FormField label={lang === 'bn' ? 'বছর অন্তর্ভুক্ত করুন' : 'Include Year'}>
                  <select
                    value={seqDraft.include_year}
                    onChange={(e) =>
                      setSeqDraft({ ...seqDraft, include_year: Number(e.target.value) })
                    }
                    className={inputBaseClass}
                  >
                    <option value={1}>{lang === 'bn' ? 'হ্যাঁ (যেমন: 2026)' : 'Yes (e.g. 2026)'}</option>
                    <option value={0}>{lang === 'bn' ? 'না' : 'No'}</option>
                  </select>
                </FormField>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <SecondaryButton type="button" onClick={() => setSeqDraft(null)}>
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </SecondaryButton>
                <PrimaryButton type="button" onClick={() => setConfirmSeq(true)}>
                  {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Format'}
                </PrimaryButton>
              </div>
            </div>
          )}
        </SectionCard>
      )}

      {tab === 'audit' && (
        <SectionCard
          title={lang === 'bn' ? 'অডিট ইতিহাস' : 'Audit History'}
          subtitle={
            lang === 'bn'
              ? 'ডাটাবেস ট্রিগারের মাধ্যমে সুরক্ষিত — কোনো রেকর্ড মুছে ফেলা বা পরিবর্তন করা যায় না।'
              : 'Protected by SQLite immutability triggers — entries cannot be edited or deleted.'
          }
          action={
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'খুঁজুন...' : 'Search audit logs...'}
                className={`${inputBaseClass} py-1.5 pl-8 text-xs`}
              />
            </div>
          }
        >
          {auditLoading ? (
            <LoadingSkeleton rows={4} />
          ) : filteredAudit.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'কোনো অডিট রেকর্ড পাওয়া যায়নি' : 'No matching audit entries'}
              description={
                lang === 'bn'
                  ? 'অন্য শব্দ দিয়ে খুঁজুন অথবা পরবর্তীতে আবার দেখুন।'
                  : 'Try a different search query or check back after making changes.'
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'সময়' : 'Timestamp'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'কার্যক্রম' : 'Action'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'বিবরণ' : 'Summary'}</th>
                    <th className="pb-2.5 text-right">{lang === 'bn' ? 'ব্যবহারকারী' : 'Actor'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAudit.map((row) => (
                    <tr key={row.id} className="h-11">
                      <td className="whitespace-nowrap pr-4 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatDateTime(row.created_at, lang, nf)}
                      </td>
                      <td className="whitespace-nowrap pr-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {row.action}
                      </td>
                      <td className="pr-4 text-slate-800 dark:text-slate-200">
                        {lang === 'bn' ? row.summary_bn : row.summary_en}
                      </td>
                      <td className="whitespace-nowrap text-right text-xs text-slate-500 dark:text-slate-400">
                        {row.actor_name}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      <ConfirmDialog
        open={confirmSeq}
        title={lang === 'bn' ? 'নম্বর সিরিজ পরিবর্তন নিশ্চিত করুন' : 'Confirm Sequence Change'}
        description={
          lang === 'bn'
            ? 'নতুন ফরম্যাট পরবর্তী সকল ডকুমেন্টের জন্য প্রযোজ্য হবে। পূর্ববর্তী কোনো নথি পরিবর্তন হবে না।'
            : 'The new format applies to all future documents. Existing document IDs remain unchanged.'
        }
        confirmLabel={lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm'}
        cancelLabel={lang === 'bn' ? 'বাতিল' : 'Cancel'}
        busy={saving}
        onCancel={() => setConfirmSeq(false)}
        onConfirm={handleConfirmSequence}
      />
    </div>
  );
}
