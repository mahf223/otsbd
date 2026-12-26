import React, { useState } from 'react';
import { Banknote, Pencil, Printer, RotateCcw, X, XCircle } from 'lucide-react';
import { formatDateTime, formatMoneyPaisa } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { formatMilliQty, inputTakaToPaisa, paisaToInputTaka } from '../../lib/phase2-api';
import {
  labelOf,
  makeIdempotencyKey,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  phase3Api,
  SALE_STATUS_LABELS,
} from '../../lib/phase3-api';
import {
  AlertBanner,
  FormField,
  inputBaseClass,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Primitives';
import type { Language, NumeralFormat } from '../../types/app';
import type { PaymentMethod, SaleDetail } from '../../types/phase3';

interface SaleDetailModalProps {
  detail: SaleDetail | null;
  lang: Language;
  numeralFormat: NumeralFormat;
  onClose: () => void;
  onUpdated: (next: SaleDetail) => void;
  onPrint: (detail: SaleDetail) => void;
  onEditDraft: (saleId: number) => void;
}

const METHODS: PaymentMethod[] = ['CASH', 'BKASH', 'NAGAD', 'ROCKET', 'BANK', 'CARD', 'OTHER'];

export function SaleDetailModal({
  detail,
  lang,
  numeralFormat,
  onClose,
  onUpdated,
  onPrint,
  onEditDraft,
}: SaleDetailModalProps) {
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CASH');
  const [payAmountRaw, setPayAmountRaw] = useState('');
  const [payNote, setPayNote] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [reversePaymentId, setReversePaymentId] = useState<number | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!detail) return null;
  const { sale, items, payments } = detail;

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaisa = inputTakaToPaisa(payAmountRaw);
    if (Number.isNaN(amountPaisa) || amountPaisa <= 0) {
      setError(lang === 'bn' ? 'সঠিক পেমেন্টের পরিমাণ লিখুন।' : 'Enter a positive payment amount.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await phase3Api.recordPayment(sale.id, {
        idempotency_key: makeIdempotencyKey(`pay-${sale.id}`),
        method: payMethod,
        amount_paisa: amountPaisa,
        reference_note: payNote.trim(),
      });
      setPayAmountRaw('');
      setPayNote('');
      setSuccess(lang === 'bn' ? 'পেমেন্ট সফলভাবে যোগ হয়েছে।' : 'Payment recorded successfully.');
      onUpdated(updated);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'পেমেন্ট সংরক্ষণ করা যায়নি।'
            : 'Could not record payment.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReversePayment = async () => {
    if (!reversePaymentId || reverseReason.trim().length < 2) {
      setError(lang === 'bn' ? 'রিভার্সের কারণ উল্লেখ করুন।' : 'Please provide a reason.');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await phase3Api.reversePayment(reversePaymentId, {
        idempotency_key: makeIdempotencyKey(`rev-${reversePaymentId}`),
        reason: reverseReason.trim(),
      });
      setReversePaymentId(null);
      setReverseReason('');
      setSuccess(
        lang === 'bn' ? 'পেমেন্ট রিভার্স সম্পন্ন হয়েছে।' : 'Payment reversed successfully.'
      );
      onUpdated(updated);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'পেমেন্ট রিভার্স করা যায়নি।'
            : 'Failed to reverse payment.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSale = async () => {
    if (cancelReason.trim().length < 2) {
      setError(
        lang === 'bn' ? 'বাতিলের কারণ কমপক্ষে ২ অক্ষরের হতে হবে।' : 'Cancellation reason is required.'
      );
      return;
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await phase3Api.cancelSale(sale.id, {
        idempotency_key: makeIdempotencyKey(`cancel-${sale.id}`),
        reason: cancelReason.trim(),
      });
      setShowCancel(false);
      setCancelReason('');
      setSuccess(
        lang === 'bn'
          ? 'চালান বাতিল এবং প্রয়োজনীয় রিভার্সাল এন্ট্রি সম্পন্ন হয়েছে।'
          : 'Sale cancelled and reversal entries recorded.'
      );
      onUpdated(updated);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'চালান বাতিল করা যায়নি।'
            : 'Failed to cancel sale.'
      );
    } finally {
      setBusy(false);
    }
  };

  const st = SALE_STATUS_LABELS[sale.status];
  const pm = PAYMENT_STATUS_LABELS[sale.payment_status];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                {sale.invoice_no}
              </h3>
              <span className={`text-xs font-semibold ${st.colorClass}`}>
                {labelOf(SALE_STATUS_LABELS, sale.status, lang)}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className={`text-xs font-semibold ${pm.colorClass}`}>
                {labelOf(PAYMENT_STATUS_LABELS, sale.payment_status, lang)}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {sale.customer_name_snapshot}
              {sale.customer_phone_snapshot ? ` · ${sale.customer_phone_snapshot}` : ''} ·{' '}
              {formatDateTime(sale.sold_at, lang, numeralFormat)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {sale.status === 'DRAFT' && (
              <SecondaryButton type="button" onClick={() => onEditDraft(sale.id)} className="px-3 py-1.5 text-xs">
                <Pencil className="h-3.5 w-3.5" />
                {lang === 'bn' ? 'POS-এ সম্পাদনা' : 'Edit in POS'}
              </SecondaryButton>
            )}
            <PrimaryButton type="button" onClick={() => onPrint(detail)} className="px-3 py-1.5 text-xs">
              <Printer className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}
            </PrimaryButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
          {success && (
            <AlertBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />
          )}

          {sale.status === 'CANCELLED' && sale.cancel_reason && (
            <AlertBanner
              variant="info"
              title={lang === 'bn' ? 'চালান বাতিলকৃত' : 'Cancelled Invoice'}
              message={`${sale.cancel_reason}`}
            />
          )}

          {/* Items Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <th className="px-3 py-2 font-semibold">{lang === 'bn' ? 'পণ্য' : 'Item'}</th>
                  <th className="px-3 py-2 text-right font-semibold">{lang === 'bn' ? 'পরিমাণ' : 'Qty'}</th>
                  <th className="px-3 py-2 text-right font-semibold">{lang === 'bn' ? 'দর' : 'Unit'}</th>
                  <th className="px-3 py-2 text-right font-semibold">{lang === 'bn' ? 'ছাড়' : 'Disc'}</th>
                  <th className="px-3 py-2 text-right font-semibold">{lang === 'bn' ? 'মোট' : 'Total'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-3 py-2">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {it.product_name_snapshot}
                        {it.variant_name_snapshot ? ` — ${it.variant_name_snapshot}` : ''}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">{it.sku_snapshot}</p>
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatMilliQty(it.quantity_milli, numeralFormat)} {it.unit_symbol_snapshot}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatMoneyPaisa(it.unit_price_paisa, numeralFormat)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {it.discount_paisa > 0
                        ? `-${formatMoneyPaisa(it.discount_paisa, numeralFormat)}`
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {formatMoneyPaisa(it.line_total_paisa, numeralFormat)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
                <span className="font-mono tabular-nums">
                  {formatMoneyPaisa(sale.subtotal_paisa, numeralFormat)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'bn' ? 'মোট ছাড়' : 'Total Discount'}</span>
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                  -{formatMoneyPaisa(sale.discount_paisa, numeralFormat)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'bn' ? 'ভ্যাট/কর' : 'Tax/VAT'}</span>
                <span className="font-mono tabular-nums">
                  {formatMoneyPaisa(sale.vat_paisa, numeralFormat)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{lang === 'bn' ? 'অতিরিক্ত চার্জ' : 'Charges'}</span>
                <span className="font-mono tabular-nums">
                  {formatMoneyPaisa(sale.additional_charges_paisa, numeralFormat)}
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-800">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between font-bold text-slate-900 dark:text-slate-100">
                  <span>{lang === 'bn' ? 'সর্বমোট বিল' : 'Grand Total'}</span>
                  <span className="font-mono tabular-nums">
                    {formatMoneyPaisa(sale.total_paisa, numeralFormat)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-emerald-700 dark:text-emerald-400">
                  <span>{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatMoneyPaisa(sale.paid_paisa, numeralFormat)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-red-600 dark:text-red-400">
                  <span>{lang === 'bn' ? 'বাকি' : 'Due'}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatMoneyPaisa(sale.due_paisa, numeralFormat)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Add Payment Form for Posted Sales with Due */}
          {sale.status === 'CONFIRMED' && sale.due_paisa > 0 && (
            <form
              onSubmit={handleAddPayment}
              className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Banknote className="h-4 w-4 text-[#0A7B9C] dark:text-[#1FBBE8]" />
                  {lang === 'bn' ? 'বকেয়া পেমেন্ট গ্রহণ' : 'Record Due Payment'}
                </h4>
                <button
                  type="button"
                  onClick={() => setPayAmountRaw(paisaToInputTaka(sale.due_paisa))}
                  className="text-xs font-semibold text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
                >
                  {lang === 'bn' ? 'সম্পূর্ণ বাকি' : 'Fill Remaining Due'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className={inputBaseClass}
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {labelOf(PAYMENT_METHOD_LABELS, m, lang)}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  inputMode="decimal"
                  value={payAmountRaw}
                  onChange={(e) => setPayAmountRaw(e.target.value)}
                  placeholder="0.00"
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'রেফারেন্স নোট' : 'Reference note'}
                  className={inputBaseClass}
                />
              </div>
              <div className="flex justify-end">
                <PrimaryButton type="submit" disabled={busy}>
                  {lang === 'bn' ? 'পেমেন্ট যোগ করুন' : 'Add Payment'}
                </PrimaryButton>
              </div>
            </form>
          )}

          {/* Payment History */}
          {payments.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'bn' ? 'পেমেন্ট ইতিহাস' : 'Payment History'}
              </h4>
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {payments.map((pmRow) => (
                  <div
                    key={pmRow.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        <span className="font-mono">{pmRow.payment_no}</span> ·{' '}
                        {labelOf(PAYMENT_METHOD_LABELS, pmRow.method, lang)}
                        {pmRow.is_reversal === 1 && (
                          <span className="ml-1.5 text-red-600 dark:text-red-400">
                            ({lang === 'bn' ? 'রিভার্সাল' : 'Reversal'})
                          </span>
                        )}
                        {pmRow.is_reversed === 1 && (
                          <span className="ml-1.5 text-slate-400">
                            ({lang === 'bn' ? 'রিভার্সকৃত' : 'Reversed'})
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDateTime(pmRow.paid_at, lang, numeralFormat)}
                        {pmRow.reference_note ? ` · ${pmRow.reference_note}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          pmRow.direction === 'OUT'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {pmRow.direction === 'OUT' ? '-' : '+'}
                        {formatMoneyPaisa(pmRow.amount_paisa, numeralFormat)}
                      </span>
                      {sale.status === 'CONFIRMED' &&
                        pmRow.is_reversal === 0 &&
                        pmRow.is_reversed === 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setReversePaymentId(pmRow.id);
                              setReverseReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-600 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" />
                            {lang === 'bn' ? 'রিভার্স' : 'Reverse'}
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reverse Payment Inline Prompt */}
          {reversePaymentId !== null && (
            <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
              <FormField label={lang === 'bn' ? 'পেমেন্ট রিভার্সের কারণ' : 'Reason for reversing payment'} required>
                <input
                  type="text"
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <SecondaryButton type="button" onClick={() => setReversePaymentId(null)}>
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </SecondaryButton>
                <PrimaryButton type="button" disabled={busy} onClick={handleReversePayment}>
                  {lang === 'bn' ? 'নিশ্চিত রিভার্স' : 'Confirm Reverse'}
                </PrimaryButton>
              </div>
            </div>
          )}

          {/* Cancel Sale Section */}
          {sale.status !== 'CANCELLED' && (
            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              {showCancel ? (
                <div className="space-y-3 rounded-lg border border-red-200 bg-red-50/60 p-4 dark:border-red-900/60 dark:bg-red-950/30">
                  <p className="text-xs font-medium text-red-800 dark:text-red-300">
                    {sale.status === 'CONFIRMED'
                      ? lang === 'bn'
                        ? 'সতর্কতা: মূল চালানটি মুছে ফেলা হবে না। এর বিপরীতে স্টক এবং পেমেন্ট রিভার্সাল এন্ট্রি তৈরি হবে।'
                        : 'The original posted sale will be preserved. Stock and payment reversal entries will be created.'
                      : lang === 'bn'
                        ? 'খসড়া চালানটি বাতিল করা হবে।'
                        : 'This draft sale will be marked cancelled.'}
                  </p>
                  <FormField label={lang === 'bn' ? 'বাতিলের কারণ' : 'Cancellation Reason'} required>
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className={inputBaseClass}
                    />
                  </FormField>
                  <div className="flex justify-end gap-2">
                    <SecondaryButton type="button" onClick={() => setShowCancel(false)}>
                      {lang === 'bn' ? 'ফিরে যান' : 'Back'}
                    </SecondaryButton>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCancelSale}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    >
                      {lang === 'bn' ? 'চালান বাতিল নিশ্চিত করুন' : 'Confirm Cancellation'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCancel(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline dark:text-red-400 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  {lang === 'bn' ? 'এই চালানটি বাতিল করুন' : 'Cancel this sale'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
