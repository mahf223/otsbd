import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { ClientApiError } from '../../lib/api';
import { bpsToInputPercent, inputPercentToBps, phase3Api } from '../../lib/phase3-api';
import {
  AlertBanner,
  FormField,
  inputBaseClass,
  PrimaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import type { Language } from '../../types/app';
import type { BillingSettings, PaperFormat, TaxMode } from '../../types/phase3';

interface BillingSettingsTabProps {
  lang: Language;
  onSaved?: () => void;
}

export function BillingSettingsTab({ lang, onSaved }: BillingSettingsTabProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [taxEnabled, setTaxEnabled] = useState(false);
  const [taxRateRaw, setTaxRateRaw] = useState('0');
  const [taxMode, setTaxMode] = useState<TaxMode>('EXCLUSIVE');
  const [taxLabel, setTaxLabel] = useState('VAT');
  const [allowPriceEditPos, setAllowPriceEditPos] = useState(true);
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [allowCreditSales, setAllowCreditSales] = useState(true);
  const [paperFormat, setPaperFormat] = useState<PaperFormat>('A4');
  const [termsBn, setTermsBn] = useState('');
  const [termsEn, setTermsEn] = useState('');

  useEffect(() => {
    let active = true;
    phase3Api
      .getBillingSettings()
      .then((cfg: BillingSettings) => {
        if (!active) return;
        setTaxEnabled(cfg.tax_enabled === 1);
        setTaxRateRaw(bpsToInputPercent(cfg.tax_rate_bps));
        setTaxMode(cfg.tax_mode);
        setTaxLabel(cfg.tax_label || 'VAT');
        setAllowPriceEditPos(cfg.allow_price_edit_pos === 1);
        setAllowNegativeStock(cfg.allow_negative_stock === 1);
        setAllowCreditSales(cfg.allow_credit_sales === 1);
        setPaperFormat(cfg.invoice_paper_format || 'A4');
        setTermsBn(cfg.invoice_terms_bn || '');
        setTermsEn(cfg.invoice_terms_en || '');
      })
      .catch(() => {
        if (active) setError(lang === 'bn' ? 'বিলিং সেটিংস লোড করা যায়নি।' : 'Failed to load billing settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lang]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const bps = inputPercentToBps(taxRateRaw);
    if (Number.isNaN(bps) || bps < 0 || bps > 10000) {
      setError(lang === 'bn' ? 'কর হার ০ থেকে ১০০% এর মধ্যে দিন।' : 'Tax rate must be 0–100%.');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await phase3Api.updateBillingSettings({
        tax_enabled: taxEnabled,
        tax_rate_bps: bps,
        tax_mode: taxMode,
        tax_label: taxLabel.trim() || 'VAT',
        allow_price_edit_pos: allowPriceEditPos,
        allow_negative_stock: allowNegativeStock,
        allow_credit_sales: allowCreditSales,
        invoice_paper_format: paperFormat,
        invoice_terms_bn: termsBn.trim(),
        invoice_terms_en: termsEn.trim(),
      });
      setSuccess(
        lang === 'bn' ? 'POS, কর ও চালান সেটিংস সংরক্ষিত হয়েছে।' : 'Billing settings saved.'
      );
      onSaved?.();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'সংরক্ষণ করা যায়নি।'
            : 'Failed to save billing settings.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-40 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900" />
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      <SectionCard
        title={lang === 'bn' ? 'ভ্যাট / কর সেটিংস' : 'Tax / VAT Configuration'}
        subtitle={
          lang === 'bn'
            ? 'পূর্ণাঙ্গ ইন্টিজার হিসাব — কোনো ফ্লোটিং-পয়েন্ট ত্রুটি নেই।'
            : 'Calculated with exact integer basis-points arithmetic.'
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 sm:col-span-2 lg:col-span-4 cursor-pointer">
            <input
              type="checkbox"
              checked={taxEnabled}
              onChange={(e) => setTaxEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#0A7B9C]"
            />
            {lang === 'bn' ? 'নতুন বিক্রয় চালানে স্বয়ংক্রিয়ভাবে ভ্যাট/কর প্রয়োগ করুন' : 'Enable Tax/VAT by default on new sales'}
          </label>

          <FormField label={lang === 'bn' ? 'করের নাম (লেবেল)' : 'Tax Label'}>
            <input
              type="text"
              value={taxLabel}
              onChange={(e) => setTaxLabel(e.target.value)}
              className={inputBaseClass}
              placeholder="VAT"
            />
          </FormField>

          <FormField label={lang === 'bn' ? 'করের হার (%)' : 'Tax Rate (%)'}>
            <input
              type="text"
              inputMode="decimal"
              value={taxRateRaw}
              onChange={(e) => setTaxRateRaw(e.target.value)}
              className={`${inputBaseClass} font-mono tabular-nums`}
              placeholder="5"
            />
          </FormField>

          <FormField label={lang === 'bn' ? 'গণনার ধরণ' : 'Tax Mode'}>
            <select
              value={taxMode}
              onChange={(e) => setTaxMode(e.target.value as TaxMode)}
              className={inputBaseClass}
            >
              <option value="EXCLUSIVE">
                {lang === 'bn' ? 'মূল্যের বাইরে (Exclusive)' : 'Exclusive (added on top)'}
              </option>
              <option value="INCLUSIVE">
                {lang === 'bn' ? 'মূল্যের ভেতরে (Inclusive)' : 'Inclusive (extracted from price)'}
              </option>
            </select>
          </FormField>

          <FormField label={lang === 'bn' ? 'ডিফল্ট কাগজের মাপ' : 'Default Invoice Format'}>
            <select
              value={paperFormat}
              onChange={(e) => setPaperFormat(e.target.value as PaperFormat)}
              className={inputBaseClass}
            >
              <option value="A4">A4 (Full Sheet)</option>
              <option value="80MM">80mm Thermal Receipt</option>
              <option value="58MM">58mm Thermal Receipt</option>
            </select>
          </FormField>
        </div>
      </SectionCard>

      <SectionCard
        title={lang === 'bn' ? 'POS ও বিক্রয় নিয়মাবলি' : 'POS & Billing Controls'}
        subtitle={
          lang === 'bn'
            ? 'ক্যাশিয়ারের জন্য মূল্য পরিবর্তন, বাকি বিক্রয় ও স্টক নীতিমালা।'
            : 'Control price editing, credit sales, and negative stock rules.'
        }
      >
        <div className="space-y-3">
          <label className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={allowPriceEditPos}
              onChange={(e) => setAllowPriceEditPos(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0A7B9C]"
            />
            <span>
              <span className="font-medium">
                {lang === 'bn' ? 'POS-এ বিক্রয় মূল্য সম্পাদনার অনুমতি দিন' : 'Allow unit price editing in POS'}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'বন্ধ থাকলে শুধুমাত্র নির্ধারিত তালিকা মূল্যেই বিক্রয় করা যাবে।'
                  : 'When disabled, POS enforces the catalog price server-side.'}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={allowCreditSales}
              onChange={(e) => setAllowCreditSales(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0A7B9C]"
            />
            <span>
              <span className="font-medium">
                {lang === 'bn' ? 'বাকিতে ও আংশিক পেমেন্টে বিক্রয় অনুমোদন করুন' : 'Allow partial and credit (due) sales'}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'বন্ধ থাকলে বিক্রয় সম্পন্ন করতে সম্পূর্ণ বিল পরিশোধ বাধ্যতামূলক হবে।'
                  : 'When disabled, every posted sale must be paid in full.'}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={allowNegativeStock}
              onChange={(e) => setAllowNegativeStock(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0A7B9C]"
            />
            <span>
              <span className="font-medium">
                {lang === 'bn' ? 'নেগেটিভ স্টকে বিক্রয়ের অনুমতি দিন' : 'Allow negative stock sales'}
              </span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn'
                  ? 'নিরাপত্তার জন্য এটি বন্ধ রাখা (ডিফল্ট) উত্তম।'
                  : 'Recommended OFF to prevent accidental overselling.'}
              </span>
            </span>
          </label>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2 dark:border-slate-800">
          <FormField label={lang === 'bn' ? 'চালানের শর্তাবলী (বাংলা)' : 'Invoice Terms (Bengali)'}>
            <textarea
              rows={2}
              value={termsBn}
              onChange={(e) => setTermsBn(e.target.value)}
              className={inputBaseClass}
              placeholder="বিক্রিত পণ্য ৭ দিনের মধ্যে শর্তসাপেক্ষে পরিবর্তনযোগ্য।"
            />
          </FormField>
          <FormField label={lang === 'bn' ? 'চালানের শর্তাবলী (English)' : 'Invoice Terms (English)'}>
            <textarea
              rows={2}
              value={termsEn}
              onChange={(e) => setTermsEn(e.target.value)}
              className={inputBaseClass}
              placeholder="Goods once sold may be exchanged within 7 days with receipt."
            />
          </FormField>
        </div>
      </SectionCard>

      <div className="flex justify-end">
        <PrimaryButton type="submit" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving
            ? lang === 'bn'
              ? 'সংরক্ষণ হচ্ছে...'
              : 'Saving...'
            : lang === 'bn'
              ? 'বিলিং সেটিংস সংরক্ষণ করুন'
              : 'Save Billing Settings'}
        </PrimaryButton>
      </div>
    </form>
  );
}
