import React from 'react';
import { CheckCircle2, FileText, Plus, Trash2 } from 'lucide-react';
import { formatMoneyPaisa } from '../../i18n/translations';
import { inputTakaToPaisa, paisaToInputTaka } from '../../lib/phase2-api';
import { labelOf, PAYMENT_METHOD_LABELS } from '../../lib/phase3-api';
import { inputBaseClass, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import type { Language, NumeralFormat } from '../../types/app';
import type { BillingSettings, DiscountType, PaymentMethod, TaxMode } from '../../types/phase3';

export interface PaymentEntryInput {
  id: string;
  method: PaymentMethod;
  amount_paisa: number;
  amount_raw: string;
  reference_note: string;
}

interface PosPaymentPanelProps {
  lang: Language;
  numeralFormat: NumeralFormat;
  settings: BillingSettings;
  subtotalPaisa: number;
  itemDiscountPaisa: number;
  overallDiscountType: DiscountType;
  overallDiscountRaw: string;
  overallDiscountPaisa: number;
  onOverallDiscountTypeChange: (t: DiscountType) => void;
  onOverallDiscountRawChange: (v: string) => void;
  discountInputRef: React.RefObject<HTMLInputElement | null>;
  applyTax: boolean;
  onApplyTaxChange: (checked: boolean) => void;
  taxRateBps: number;
  taxMode: TaxMode;
  taxPaisa: number;
  additionalChargesRaw: string;
  onAdditionalChargesRawChange: (v: string) => void;
  grandTotalPaisa: number;
  payments: PaymentEntryInput[];
  onPaymentsChange: (next: PaymentEntryInput[]) => void;
  paymentAmountRef: React.RefObject<HTMLInputElement | null>;
  notes: string;
  onNotesChange: (v: string) => void;
  editingInvoiceNo: string | null;
  busy: boolean;
  disabled: boolean;
  onSaveDraft: () => void;
  onCompleteSale: () => void;
}

const METHODS: PaymentMethod[] = ['CASH', 'BKASH', 'NAGAD', 'ROCKET', 'BANK', 'CARD', 'OTHER'];

export function PosPaymentPanel({
  lang,
  numeralFormat,
  settings,
  subtotalPaisa,
  itemDiscountPaisa,
  overallDiscountType,
  overallDiscountRaw,
  overallDiscountPaisa,
  onOverallDiscountTypeChange,
  onOverallDiscountRawChange,
  discountInputRef,
  applyTax,
  onApplyTaxChange,
  taxRateBps,
  taxMode,
  taxPaisa,
  additionalChargesRaw,
  onAdditionalChargesRawChange,
  grandTotalPaisa,
  payments,
  onPaymentsChange,
  paymentAmountRef,
  notes,
  onNotesChange,
  editingInvoiceNo,
  busy,
  disabled,
  onSaveDraft,
  onCompleteSale,
}: PosPaymentPanelProps) {
  const totalPaid = payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0);
  const duePaisa = Math.max(0, grandTotalPaisa - totalPaid);
  const overpayment = totalPaid > grandTotalPaisa;
  const creditBlocked = duePaisa > 0 && settings.allow_credit_sales !== 1;

  const updatePaymentRow = (id: string, patch: Partial<PaymentEntryInput>) => {
    onPaymentsChange(payments.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addPaymentRow = () => {
    const remaining = Math.max(0, grandTotalPaisa - totalPaid);
    onPaymentsChange([
      ...payments,
      {
        id: `pm-${Date.now()}-${payments.length}`,
        method: 'BKASH',
        amount_paisa: remaining,
        amount_raw: remaining > 0 ? paisaToInputTaka(remaining) : '',
        reference_note: '',
      },
    ]);
  };

  const removePaymentRow = (id: string) => {
    if (payments.length <= 1) {
      updatePaymentRow(id, { amount_paisa: 0, amount_raw: '' });
      return;
    }
    onPaymentsChange(payments.filter((p) => p.id !== id));
  };

  const fillFullCash = () => {
    const first = payments[0] ?? {
      id: `pm-${Date.now()}`,
      method: 'CASH' as PaymentMethod,
      amount_paisa: grandTotalPaisa,
      amount_raw: paisaToInputTaka(grandTotalPaisa),
      reference_note: '',
    };
    onPaymentsChange([
      {
        ...first,
        amount_paisa: grandTotalPaisa,
        amount_raw: grandTotalPaisa > 0 ? paisaToInputTaka(grandTotalPaisa) : '',
      },
    ]);
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      {/* Totals Breakdown */}
      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
          <span>{lang === 'bn' ? 'মোট মূল্য (Subtotal)' : 'Subtotal'}</span>
          <span className="font-mono tabular-nums">
            {formatMoneyPaisa(subtotalPaisa, numeralFormat)}
          </span>
        </div>

        {itemDiscountPaisa > 0 && (
          <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
            <span>{lang === 'bn' ? 'পণ্যের ছাড়' : 'Item Discount'}</span>
            <span className="font-mono tabular-nums">
              -{formatMoneyPaisa(itemDiscountPaisa, numeralFormat)}
            </span>
          </div>
        )}

        {/* Overall Discount Row */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-400">
            {lang === 'bn' ? 'সামগ্রিক ছাড় (F6)' : 'Overall Disc (F6)'}
          </span>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Overall discount type"
              value={overallDiscountType}
              onChange={(e) => onOverallDiscountTypeChange(e.target.value as DiscountType)}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="FIXED">৳</option>
              <option value="PERCENT">%</option>
            </select>
            <input
              ref={discountInputRef}
              type="text"
              inputMode="decimal"
              value={overallDiscountRaw}
              onChange={(e) => onOverallDiscountRawChange(e.target.value)}
              placeholder="0"
              className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#0A7B9C] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>
        {overallDiscountPaisa > 0 && (
          <div className="flex justify-end font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400">
            -{formatMoneyPaisa(overallDiscountPaisa, numeralFormat)}
          </div>
        )}

        {/* Tax Toggle & Display */}
        {taxRateBps > 0 && (
          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={applyTax}
                onChange={(e) => onApplyTaxChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0A7B9C]"
              />
              <span className="text-xs">
                {settings.tax_label || 'VAT'} ({(taxRateBps / 100).toFixed(taxRateBps % 100 === 0 ? 0 : 2)}%{taxMode === 'INCLUSIVE' ? (lang === 'bn' ? ' অন্তর্ভুক্ত' : ' incl.') : ''})
              </span>
            </label>
            <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
              {applyTax ? formatMoneyPaisa(taxPaisa, numeralFormat) : formatMoneyPaisa(0, numeralFormat)}
            </span>
          </div>
        )}

        {/* Additional Charges */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-400">
            {lang === 'bn' ? 'অতিরিক্ত চার্জ' : 'Additional Charges'}
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={additionalChargesRaw}
            onChange={(e) => onAdditionalChargesRawChange(e.target.value)}
            placeholder="0"
            className="w-24 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#0A7B9C] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {/* Grand Total */}
        <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-800">
          <span className="text-base font-bold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'সর্বমোট বিল' : 'Grand Total'}
          </span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
            {formatMoneyPaisa(grandTotalPaisa, numeralFormat)}
          </span>
        </div>
      </div>

      {/* Payment Lines */}
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'bn' ? 'পেমেন্ট গ্রহণ (F9)' : 'Payment Received (F9)'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fillFullCash}
              className="text-[11px] font-semibold text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              {lang === 'bn' ? 'পূর্ণ পরিশোধ' : 'Full Paid'}
            </button>
            <button
              type="button"
              onClick={addPaymentRow}
              className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              {lang === 'bn' ? 'ভাগ করুন' : 'Split'}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {payments.map((row, idx) => (
            <div key={row.id} className="flex items-center gap-1.5">
              <select
                value={row.method}
                onChange={(e) =>
                  updatePaymentRow(row.id, { method: e.target.value as PaymentMethod })
                }
                className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {labelOf(PAYMENT_METHOD_LABELS, m, lang)}
                  </option>
                ))}
              </select>
              <input
                ref={idx === 0 ? paymentAmountRef : undefined}
                type="text"
                inputMode="decimal"
                value={row.amount_raw}
                onChange={(e) => {
                  const val = e.target.value;
                  const parsed = inputTakaToPaisa(val);
                  updatePaymentRow(row.id, {
                    amount_raw: val,
                    amount_paisa: Number.isNaN(parsed) || parsed < 0 ? 0 : parsed,
                  });
                }}
                placeholder="0.00"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 focus:border-[#0A7B9C] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {payments.length > 1 && (
                <button
                  type="button"
                  onClick={() => removePaymentRow(row.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Paid / Due readout */}
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950">
          <div>
            <span className="text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'পরিশোধিত' : 'Paid'}:{' '}
            </span>
            <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatMoneyPaisa(totalPaid, numeralFormat)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'বাকি' : 'Due'}:{' '}
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                duePaisa > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              {formatMoneyPaisa(duePaisa, numeralFormat)}
            </span>
          </div>
        </div>

        {overpayment && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {lang === 'bn'
              ? 'পরিশোধিত টাকা মোট বিলের চেয়ে বেশি হতে পারবে না।'
              : 'Paid amount cannot exceed grand total.'}
          </p>
        )}
        {creditBlocked && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {lang === 'bn'
              ? 'সেটিংসে বাকি বিক্রয় বন্ধ আছে। সম্পূর্ণ টাকা গ্রহণ করুন।'
              : 'Credit sales are disabled in Billing Settings.'}
          </p>
        )}
      </div>

      {/* Notes */}
      <input
        type="text"
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        placeholder={lang === 'bn' ? 'চালানের নোট (ঐচ্ছিক)...' : 'Invoice notes (optional)...'}
        className={`${inputBaseClass} py-1.5 text-xs`}
      />

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <SecondaryButton
          type="button"
          disabled={disabled || busy}
          onClick={onSaveDraft}
          className="w-full"
        >
          <FileText className="h-4 w-4" />
          {editingInvoiceNo
            ? lang === 'bn'
              ? 'খসড়া আপডেট'
              : 'Update Draft'
            : lang === 'bn'
              ? 'খসড়া সংরক্ষণ'
              : 'Save Draft'}
        </SecondaryButton>
        <PrimaryButton
          type="button"
          disabled={disabled || busy || overpayment || creditBlocked}
          onClick={onCompleteSale}
          className="w-full"
        >
          <CheckCircle2 className="h-4 w-4" />
          {busy
            ? lang === 'bn'
              ? 'প্রসেস হচ্ছে...'
              : 'Posting...'
            : lang === 'bn'
              ? 'বিক্রয় সম্পন্ন (F8)'
              : 'Complete (F8)'}
        </PrimaryButton>
      </div>
    </div>
  );
}
