import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { BusinessLogoUploader } from '../../components/ui/BusinessLogoUploader';
import {
  AlertBanner,
  BrandLogo,
  FormField,
  inputBaseClass,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import {
  BD_DISTRICTS,
  BUSINESS_TYPE_LABELS,
  MONTHS_BN,
  MONTHS_EN,
  toLocalDigits,
} from '../../i18n/translations';
import { api, ClientApiError } from '../../lib/api';
import { phase6Api } from '../../lib/phase6-api';
import type {
  BusinessProfile,
  BusinessType,
  Language,
  NumeralFormat,
  SetupWizardPayload,
  ThemeMode,
} from '../../types/app';

export function BusinessSetupWizard({
  initialProfile,
  onCompleted,
  onCancel,
  onPreviewTheme,
  onPreviewLanguage,
}: {
  initialProfile: BusinessProfile;
  onCompleted: (profile: BusinessProfile) => void;
  onCancel?: () => void;
  onPreviewTheme: (theme: ThemeMode) => void;
  onPreviewLanguage: (lang: Language) => void;
}) {
  const { authStatus, logoVersion, bumpLogoVersion, refreshAuthStatus } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState<SetupWizardPayload>({
    shop_name_bn: initialProfile.shop_name_bn || '',
    shop_name_en: initialProfile.shop_name_en || '',
    tagline: initialProfile.tagline || '',
    business_type: initialProfile.business_type || 'RETAIL',
    owner_name: initialProfile.owner_name || '',
    phone: initialProfile.phone || '',
    email: initialProfile.email || '',
    address: initialProfile.address || '',
    district: initialProfile.district || 'ঢাকা',
    trade_license: initialProfile.trade_license || '',
    bin_number: initialProfile.bin_number || '',
    default_language: initialProfile.default_language || 'bn',
    numeral_format: initialProfile.numeral_format || 'bn',
    theme: initialProfile.theme || 'light',
    fiscal_year_start_month: initialProfile.fiscal_year_start_month || 7,
    invoice_prefix: initialProfile.invoice_prefix || 'INV',
    purchase_prefix: initialProfile.purchase_prefix || 'PUR',
    sale_return_prefix: initialProfile.sale_return_prefix || 'SRN',
    purchase_return_prefix: initialProfile.purchase_return_prefix || 'PRN',
    receipt_footer_bn:
      initialProfile.receipt_footer_bn || 'আমাদের কাছ থেকে কেনাকাটার জন্য ধন্যবাদ।',
    receipt_footer_en: initialProfile.receipt_footer_en || 'Thank you for shopping with us.',
    low_stock_default_milli: initialProfile.low_stock_default_milli ?? 5000,
  });

  const lang = form.default_language;
  const nf = form.numeral_format;
  const year = new Date().getFullYear();

  const updateField = <K extends keyof SetupWizardPayload>(
    key: K,
    value: SetupWizardPayload[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    const errs: Record<string, string> = {};
    if (targetStep === 1) {
      if (form.shop_name_bn.trim().length < 2) {
        errs.shop_name_bn =
          lang === 'bn'
            ? 'দোকান বা প্রতিষ্ঠানের বাংলা নাম লিখুন।'
            : 'Please enter the shop name in Bengali.';
      }
      if (form.owner_name.trim().length < 2) {
        errs.owner_name =
          lang === 'bn' ? 'মালিক বা পরিচালকের নাম লিখুন।' : 'Please enter the owner name.';
      }
      if (!/^[0-9+\-\s()]{6,24}$/.test(form.phone.trim())) {
        errs.phone =
          lang === 'bn' ? 'সঠিক মোবাইল বা ফোন নম্বর লিখুন।' : 'Please enter a valid phone number.';
      }
      if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        errs.email = lang === 'bn' ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email.';
      }
      if (form.address.trim().length < 3) {
        errs.address = lang === 'bn' ? 'দোকানের পূর্ণ ঠিকানা লিখুন।' : 'Please enter the address.';
      }
    }
    if (targetStep === 3) {
      const prefixRegex = /^[A-Z0-9-]{2,8}$/;
      if (!prefixRegex.test(form.invoice_prefix)) {
        errs.invoice_prefix =
          lang === 'bn'
            ? '২-৮ অক্ষরের বড় হাতের ইংরেজি/সংখ্যা ব্যবহার করুন।'
            : 'Use 2–8 uppercase letters, digits, or hyphens.';
      }
      if (!prefixRegex.test(form.purchase_prefix)) {
        errs.purchase_prefix =
          lang === 'bn'
            ? '২-৮ অক্ষরের বড় হাতের ইংরেজি/সংখ্যা ব্যবহার করুন।'
            : 'Use 2–8 uppercase letters, digits, or hyphens.';
      }
      if (!prefixRegex.test(form.sale_return_prefix)) {
        errs.sale_return_prefix =
          lang === 'bn'
            ? '২-৮ অক্ষরের বড় হাতের ইংরেজি/সংখ্যা ব্যবহার করুন।'
            : 'Use 2–8 uppercase letters, digits, or hyphens.';
      }
      if (!prefixRegex.test(form.purchase_return_prefix)) {
        errs.purchase_return_prefix =
          lang === 'bn'
            ? '২-৮ অক্ষরের বড় হাতের ইংরেজি/সংখ্যা ব্যবহার করুন।'
            : 'Use 2–8 uppercase letters, digits, or hyphens.';
      }
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleNext = () => {
    setErrorMsg(null);
    if (step === 1 && !validateStep(1)) return;
    if (step === 3 && !validateStep(3)) return;
    setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s));
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!validateStep(1)) {
      setStep(1);
      return;
    }
    if (!validateStep(3)) {
      setStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const saved = await api.completeSetup(form);
      onCompleted(saved);
    } catch (err) {
      if (err instanceof ClientApiError) {
        setErrorMsg(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'সেটআপ সংরক্ষণ করা যায়নি। পুনরায় চেষ্টা করুন।'
            : 'Could not save setup configuration. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    { id: 1, bn: 'ব্যবসার পরিচয়', en: 'Business Identity' },
    { id: 2, bn: 'ভাষা ও প্রদর্শন', en: 'Language & Display' },
    { id: 3, bn: 'চালান ও নম্বর', en: 'Document Numbering' },
    { id: 4, bn: 'যাচাই ও শুরু', en: 'Review & Launch' },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:py-12 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BrandLogo size={40} />
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                OTS Business Desk
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'প্রাথমিক ব্যবসা সেটআপ · সম্পূর্ণ অফলাইন SQLite ডাটাবেস'
                  : 'Initial Business Setup · Fully Offline SQLite Database'}
              </p>
            </div>
          </div>
          {onCancel && (
            <SecondaryButton type="button" onClick={onCancel}>
              {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
            </SecondaryButton>
          )}
        </div>

        {/* Stepper */}
        <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < step) setStep(s.id);
                }}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:bg-[#1FBBE8]/15 dark:text-[#66d7f5]'
                    : done
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 cursor-pointer dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500'
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/80 font-mono text-xs font-semibold tabular-nums dark:bg-slate-950/70">
                  {done ? <Check className="h-3.5 w-3.5" /> : toLocalDigits(s.id, nf)}
                </span>
                <span className="truncate text-xs font-medium">
                  {lang === 'bn' ? s.bn : s.en}
                </span>
              </button>
            );
          })}
        </div>

        {/* Wizard Surface */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="p-6 sm:p-8">
            {errorMsg && (
              <div className="mb-6">
                <AlertBanner
                  variant="error"
                  message={errorMsg}
                  onDismiss={() => setErrorMsg(null)}
                />
              </div>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? 'দোকান ও মালিকের তথ্য' : 'Shop & Owner Information'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'এই তথ্যগুলো আপনার চালান, রসিদ এবং ব্যবসার রিপোর্টে প্রদর্শিত হবে। সব তথ্য আপনার কম্পিউটারেই সংরক্ষিত থাকবে।'
                      : 'These details appear on invoices, receipts, and reports. All data stays strictly on this computer.'}
                  </p>
                </div>

                <BusinessLogoUploader
                  lang={lang}
                  hasServerLogo={Boolean(authStatus?.has_logo)}
                  logoVersion={logoVersion}
                  onFileSelected={async (base64) => {
                    try {
                      await phase6Api.uploadBusinessLogo(base64);
                      bumpLogoVersion();
                      await refreshAuthStatus();
                    } catch (err) {
                      const msg =
                        err instanceof ClientApiError
                          ? lang === 'bn'
                            ? err.payload.message_bn
                            : err.payload.message_en
                          : lang === 'bn'
                            ? 'লোগো আপলোড করা যায়নি।'
                            : 'Could not upload logo.';
                      throw new Error(msg);
                    }
                  }}
                  onRemove={async () => {
                    await phase6Api.removeBusinessLogo();
                    bumpLogoVersion();
                    await refreshAuthStatus();
                  }}
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    label={lang === 'bn' ? 'দোকানের নাম (বাংলা)' : 'Shop Name (Bengali)'}
                    required
                    htmlFor="wiz-shop-bn"
                    error={fieldErrors.shop_name_bn}
                  >
                    <input
                      id="wiz-shop-bn"
                      type="text"
                      value={form.shop_name_bn}
                      onChange={(e) => updateField('shop_name_bn', e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: রহমান জেনারেল স্টোর' : 'e.g., রহমান জেনারেল স্টোর'}
                      className={inputBaseClass}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'দোকানের নাম (ইংরেজি, ঐচ্ছিক)' : 'Shop Name (English, Optional)'}
                    htmlFor="wiz-shop-en"
                  >
                    <input
                      id="wiz-shop-en"
                      type="text"
                      value={form.shop_name_en}
                      onChange={(e) => updateField('shop_name_en', e.target.value)}
                      placeholder="e.g., Rahman General Store"
                      className={inputBaseClass}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'ব্যবসার ধরন' : 'Business Type'}
                    htmlFor="wiz-type"
                  >
                    <select
                      id="wiz-type"
                      value={form.business_type}
                      onChange={(e) =>
                        updateField('business_type', e.target.value as BusinessType)
                      }
                      className={inputBaseClass}
                    >
                      {(['RETAIL', 'WHOLESALE', 'RETAIL_WHOLESALE'] as const).map((t) => (
                        <option key={t} value={t}>
                          {lang === 'bn' ? BUSINESS_TYPE_LABELS[t].bn : BUSINESS_TYPE_LABELS[t].en}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'মালিক / পরিচালকের নাম' : 'Owner / Manager Name'}
                    required
                    htmlFor="wiz-owner"
                    error={fieldErrors.owner_name}
                  >
                    <input
                      id="wiz-owner"
                      type="text"
                      value={form.owner_name}
                      onChange={(e) => updateField('owner_name', e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: আব্দুল্লাহ আল মাহমুদ' : 'Full name'}
                      className={inputBaseClass}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone Number'}
                    required
                    htmlFor="wiz-phone"
                    error={fieldErrors.phone}
                  >
                    <input
                      id="wiz-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="017XXXXXXXX"
                      className={`${inputBaseClass} tabular-nums`}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                    htmlFor="wiz-email"
                    error={fieldErrors.email}
                  >
                    <input
                      id="wiz-email"
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="shop@example.com"
                      className={inputBaseClass}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'জেলা' : 'District'}
                    htmlFor="wiz-district"
                  >
                    <select
                      id="wiz-district"
                      value={form.district}
                      onChange={(e) => updateField('district', e.target.value)}
                      className={inputBaseClass}
                    >
                      {BD_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'ট্রেড লাইসেন্স (ঐচ্ছিক)' : 'Trade License (Optional)'}
                    htmlFor="wiz-trade"
                  >
                    <input
                      id="wiz-trade"
                      type="text"
                      value={form.trade_license}
                      onChange={(e) => updateField('trade_license', e.target.value)}
                      placeholder={lang === 'bn' ? 'ট্রেড লাইসেন্স নম্বর' : 'License number'}
                      className={inputBaseClass}
                    />
                  </FormField>
                </div>

                <FormField
                  label={lang === 'bn' ? 'দোকানের ঠিকানা' : 'Shop Address'}
                  required
                  htmlFor="wiz-address"
                  error={fieldErrors.address}
                >
                  <input
                    id="wiz-address"
                    type="text"
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'দোকান নম্বর, রোড, বাজার / এলাকা'
                        : 'Shop no, road, market / area'
                    }
                    className={inputBaseClass}
                  />
                </FormField>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? 'ভাষা, সংখ্যা এবং থিম' : 'Language, Numerals & Theme'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'আপনার পছন্দ অনুযায়ী সফটওয়্যারের ভাষা, সংখ্যার ধরন ও ডিসপ্লে থিম নির্ধারণ করুন।'
                      : 'Choose your preferred interface language, numeral style, and display theme.'}
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'ডিফল্ট ভাষা' : 'Default Language'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'bn', title: 'বাংলা', sub: 'ডিফল্ট' },
                          { id: 'en', title: 'English', sub: 'Optional' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            updateField('default_language', opt.id);
                            onPreviewLanguage(opt.id);
                          }}
                          className={`rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
                            form.default_language === opt.id
                              ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:text-[#66d7f5]'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-sm font-semibold">{opt.title}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {opt.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'সংখ্যার ফরম্যাট' : 'Numeral Format'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'bn', title: 'বাংলা সংখ্যা', sub: '৳১২,৫০০.০০' },
                          { id: 'en', title: 'English Digits', sub: '৳12,500.00' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField('numeral_format', opt.id as NumeralFormat)}
                          className={`rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
                            form.numeral_format === opt.id
                              ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:text-[#66d7f5]'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="text-sm font-semibold">{opt.title}</div>
                          <div className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {opt.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      {lang === 'bn' ? 'থিম নির্বাচন' : 'Appearance Theme'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'light', title: lang === 'bn' ? 'লাইট থিম' : 'Light Theme' },
                          { id: 'dark', title: lang === 'bn' ? 'ডার্ক থিম' : 'Dark Theme' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            updateField('theme', opt.id);
                            onPreviewTheme(opt.id);
                          }}
                          className={`rounded-lg border px-4 py-3 text-left text-sm font-semibold transition-colors cursor-pointer ${
                            form.theme === opt.id
                              ? 'border-[#0A7B9C] bg-[#1FBBE8]/10 text-[#086580] dark:border-[#1FBBE8] dark:text-[#66d7f5]'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt.title}
                        </button>
                      ))}
                    </div>
                  </div>

                  <FormField
                    label={lang === 'bn' ? 'অর্থবছর শুরুর মাস' : 'Fiscal Year Start Month'}
                    htmlFor="wiz-fy"
                    hint={
                      lang === 'bn'
                        ? 'বাংলাদেশে সাধারণত জুলাই মাস থেকে অর্থবছর শুরু হয়।'
                        : 'In Bangladesh, the fiscal year typically starts in July.'
                    }
                  >
                    <select
                      id="wiz-fy"
                      value={form.fiscal_year_start_month}
                      onChange={(e) =>
                        updateField('fiscal_year_start_month', Number(e.target.value))
                      }
                      className={inputBaseClass}
                    >
                      {(lang === 'bn' ? MONTHS_BN : MONTHS_EN).map((m, idx) => (
                        <option key={m} value={idx + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {lang === 'bn' ? 'মুদ্রা ও হিসাব নির্ভুলতা:' : 'Currency & Precision:'}
                  </strong>{' '}
                  {lang === 'bn'
                    ? 'বাংলাদেশি টাকা (BDT · ৳)। ফ্লোটিং-পয়েন্ট ত্রুটি এড়াতে সব আর্থিক হিসাব ডাটাবেসে পূর্ণসংখ্যা পয়সায় (১ টাকা = ১০০ পয়সা) সংরক্ষিত হয়।'
                    : 'Bangladeshi Taka (BDT · ৳). All monetary amounts are stored strictly as integer paisa (1 BDT = 100 paisa) to eliminate floating-point rounding errors.'}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? 'চালান নম্বর সিরিজ ও রসিদ বার্তা' : 'Document Numbering & Receipt Footer'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'প্রতিটি আর্থিক নথির জন্য স্বয়ংক্রিয়ভাবে একটি অনন্য (Unique) নম্বর তৈরি হবে।'
                      : 'Every financial document automatically receives a unique sequential identifier.'}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    label={lang === 'bn' ? 'বিক্রয় চালান প্রিফিক্স' : 'Sales Invoice Prefix'}
                    htmlFor="wiz-inv"
                    hint={`${lang === 'bn' ? 'নমুনা:' : 'Preview:'} ${form.invoice_prefix}-${year}-00001`}
                    error={fieldErrors.invoice_prefix}
                  >
                    <input
                      id="wiz-inv"
                      type="text"
                      value={form.invoice_prefix}
                      onChange={(e) =>
                        updateField('invoice_prefix', e.target.value.toUpperCase())
                      }
                      className={`${inputBaseClass} font-mono uppercase`}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'ক্রয় চালান প্রিফিক্স' : 'Purchase Order Prefix'}
                    htmlFor="wiz-pur"
                    hint={`${lang === 'bn' ? 'নমুনা:' : 'Preview:'} ${form.purchase_prefix}-${year}-00001`}
                    error={fieldErrors.purchase_prefix}
                  >
                    <input
                      id="wiz-pur"
                      type="text"
                      value={form.purchase_prefix}
                      onChange={(e) =>
                        updateField('purchase_prefix', e.target.value.toUpperCase())
                      }
                      className={`${inputBaseClass} font-mono uppercase`}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'বিক্রয় ফেরত প্রিফিক্স' : 'Sales Return Prefix'}
                    htmlFor="wiz-srn"
                    hint={`${lang === 'bn' ? 'নমুনা:' : 'Preview:'} ${form.sale_return_prefix}-${year}-00001`}
                    error={fieldErrors.sale_return_prefix}
                  >
                    <input
                      id="wiz-srn"
                      type="text"
                      value={form.sale_return_prefix}
                      onChange={(e) =>
                        updateField('sale_return_prefix', e.target.value.toUpperCase())
                      }
                      className={`${inputBaseClass} font-mono uppercase`}
                    />
                  </FormField>

                  <FormField
                    label={lang === 'bn' ? 'ক্রয় ফেরত প্রিফিক্স' : 'Purchase Return Prefix'}
                    htmlFor="wiz-prn"
                    hint={`${lang === 'bn' ? 'নমুনা:' : 'Preview:'} ${form.purchase_return_prefix}-${year}-00001`}
                    error={fieldErrors.purchase_return_prefix}
                  >
                    <input
                      id="wiz-prn"
                      type="text"
                      value={form.purchase_return_prefix}
                      onChange={(e) =>
                        updateField('purchase_return_prefix', e.target.value.toUpperCase())
                      }
                      className={`${inputBaseClass} font-mono uppercase`}
                    />
                  </FormField>
                </div>

                <FormField
                  label={lang === 'bn' ? 'ডিফল্ট লো-স্টক সতর্কতা সীমা' : 'Default Low-Stock Alert Quantity'}
                  htmlFor="wiz-lowstock"
                >
                  <input
                    id="wiz-lowstock"
                    type="number"
                    min={0}
                    step={1}
                    value={Math.trunc(form.low_stock_default_milli / 1000)}
                    onChange={(e) =>
                      updateField(
                        'low_stock_default_milli',
                        Math.max(0, Math.trunc(Number(e.target.value) || 0)) * 1000
                      )
                    }
                    className={`${inputBaseClass} max-w-xs tabular-nums`}
                  />
                </FormField>

                <FormField
                  label={lang === 'bn' ? 'রসিদের নিচের বার্তা (বাংলা)' : 'Receipt Footer (Bengali)'}
                  htmlFor="wiz-footer-bn"
                >
                  <input
                    id="wiz-footer-bn"
                    type="text"
                    value={form.receipt_footer_bn}
                    onChange={(e) => updateField('receipt_footer_bn', e.target.value)}
                    className={inputBaseClass}
                  />
                </FormField>

                <FormField
                  label={lang === 'bn' ? 'রসিদের নিচের বার্তা (ইংরেজি)' : 'Receipt Footer (English)'}
                  htmlFor="wiz-footer-en"
                >
                  <input
                    id="wiz-footer-en"
                    type="text"
                    value={form.receipt_footer_en}
                    onChange={(e) => updateField('receipt_footer_en', e.target.value)}
                    className={inputBaseClass}
                  />
                </FormField>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'bn' ? 'তথ্য যাচাই ও সেটআপ সম্পন্ন করুন' : 'Review & Complete Setup'}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? 'নিচের তথ্যগুলো স্থানীয় SQLite ডাটাবেসে একটি একক ট্রানজ্যাকশনে সংরক্ষিত হবে।'
                        : 'The details below will be committed to your local SQLite database inside a single transaction.'}
                    </p>
                  </div>
                </div>

                <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
                  {[
                    [
                      lang === 'bn' ? 'দোকানের নাম' : 'Shop Name',
                      `${form.shop_name_bn}${form.shop_name_en ? ` (${form.shop_name_en})` : ''}`,
                    ],
                    [
                      lang === 'bn' ? 'ব্যবসার ধরন' : 'Business Type',
                      lang === 'bn'
                        ? BUSINESS_TYPE_LABELS[form.business_type].bn
                        : BUSINESS_TYPE_LABELS[form.business_type].en,
                    ],
                    [lang === 'bn' ? 'মালিক / পরিচালক' : 'Owner', form.owner_name],
                    [lang === 'bn' ? 'মোবাইল' : 'Phone', form.phone],
                    [
                      lang === 'bn' ? 'ঠিকানা' : 'Address',
                      `${form.address}, ${form.district}`,
                    ],
                    [
                      lang === 'bn' ? 'ভাষা ও সংখ্যা' : 'Language & Digits',
                      `${form.default_language === 'bn' ? 'বাংলা' : 'English'} · ${form.numeral_format === 'bn' ? 'বাংলা সংখ্যা' : 'English Digits'} · BDT (৳)`,
                    ],
                    [
                      lang === 'bn' ? 'চালান সিরিজ' : 'Document Prefixes',
                      `${form.invoice_prefix} / ${form.purchase_prefix} / ${form.sale_return_prefix} / ${form.purchase_return_prefix}`,
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex flex-col justify-between gap-1 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/50 sm:px-8">
            <SecondaryButton
              type="button"
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
              disabled={step === 1 || submitting}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{lang === 'bn' ? 'পূর্ববর্তী' : 'Back'}</span>
            </SecondaryButton>

            {step < 4 ? (
              <PrimaryButton type="button" onClick={handleNext}>
                <span>{lang === 'bn' ? 'পরবর্তী ধাপ' : 'Continue'}</span>
                <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
            ) : (
              <PrimaryButton type="button" onClick={handleSubmit} disabled={submitting}>
                <Check className="h-4 w-4" />
                <span>
                  {submitting
                    ? lang === 'bn'
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : lang === 'bn'
                      ? 'সেটআপ সম্পন্ন ও শুরু করুন'
                      : 'Complete Setup & Launch'}
                </span>
              </PrimaryButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
