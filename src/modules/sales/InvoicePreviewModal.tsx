import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { formatDateTime, formatMoneyPaisa } from '../../i18n/translations';
import { formatMilliQty, paisaToInputTaka } from '../../lib/phase2-api';
import {
  labelOf,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SALE_STATUS_LABELS,
} from '../../lib/phase3-api';
import { PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import { ShopLogo } from '../../components/ui/ShopLogo';
import { useAuth } from '../../contexts/AuthContext';
import type { Language, NumeralFormat } from '../../types/app';
import type { PaperFormat, SaleDetail } from '../../types/phase3';

interface InvoicePreviewModalProps {
  detail: SaleDetail | null;
  lang: Language;
  numeralFormat: NumeralFormat;
  defaultPaperFormat?: PaperFormat;
  onClose: () => void;
}

export function InvoicePreviewModal({
  detail,
  lang,
  numeralFormat,
  defaultPaperFormat = 'A4',
  onClose,
}: InvoicePreviewModalProps) {
  const { authStatus, logoVersion } = useAuth();
  const [paperFormat, setPaperFormat] = useState<PaperFormat>(
    detail?.business.invoice_paper_format ?? defaultPaperFormat
  );

  if (!detail) return null;
  const { sale, items, payments, business } = detail;
  const isThermal = paperFormat === '80MM' || paperFormat === '58MM';
  const shopName = lang === 'bn' ? business.shop_name_bn : business.shop_name_en || business.shop_name_bn;
  const footerText =
    lang === 'bn'
      ? business.receipt_footer_bn || business.receipt_footer_en
      : business.receipt_footer_en || business.receipt_footer_bn;
  const termsText =
    lang === 'bn'
      ? business.invoice_terms_bn || business.invoice_terms_en || ''
      : business.invoice_terms_en || business.invoice_terms_bn || '';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/60 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      {/* Modal Controls (hidden during print) */}
      <div className="mx-auto mb-3 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'চালান প্রিভিউ' : 'Invoice Preview'}
          </span>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {sale.invoice_no}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
            {(['A4', '80MM', '58MM'] as PaperFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setPaperFormat(fmt)}
                className={`px-3 py-1.5 font-mono text-xs font-semibold cursor-pointer ${
                  paperFormat === fmt
                    ? 'bg-[#0A7B9C] text-white dark:bg-[#1FBBE8] dark:text-slate-950'
                    : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
          <PrimaryButton type="button" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            {lang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}
          </PrimaryButton>
          <SecondaryButton type="button" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </SecondaryButton>
        </div>
      </div>

      {/* Scrollable Preview Sheet */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 justify-center overflow-y-auto rounded-xl border border-slate-200 bg-slate-200/70 p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-950">
        <div
          id="ots-printable-invoice"
          data-paper={paperFormat}
          className={`h-fit bg-white text-slate-900 shadow-sm ${
            paperFormat === 'A4'
              ? 'w-full max-w-[794px] rounded-md border border-slate-200 p-8 sm:p-10'
              : paperFormat === '80MM'
                ? 'w-[302px] border border-dashed border-slate-300 p-4 text-[11px]'
                : 'w-[220px] border border-dashed border-slate-300 p-3 text-[10px]'
          }`}
        >
          {/* Business Header */}
          <div
            className={`${
              isThermal
                ? 'flex flex-col items-center border-b border-dashed border-slate-400 pb-3 text-center'
                : 'flex items-start justify-between gap-4 border-b border-slate-300 pb-5'
            }`}
          >
            <div className={isThermal ? 'flex flex-col items-center gap-1' : 'flex items-start gap-3'}>
              {!isThermal && (
                <ShopLogo
                  hasLogo={Boolean(authStatus?.has_logo)}
                  logoVersion={logoVersion}
                  size={44}
                  alt={shopName}
                />
              )}
              <div>
                <h1 className={`${isThermal ? 'text-sm' : 'text-xl'} font-bold text-slate-900`}>
                  {shopName}
                </h1>
                {business.tagline && (
                  <p className="text-[11px] text-slate-600">{business.tagline}</p>
                )}
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {[business.address, business.district].filter(Boolean).join(', ')}
                </p>
                <p className="font-mono text-[11px] text-slate-600">
                  {[business.phone, business.email].filter(Boolean).join(' · ')}
                </p>
                {(business.bin_number || business.trade_license) && (
                  <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                    {business.bin_number ? `BIN: ${business.bin_number}` : ''}
                    {business.bin_number && business.trade_license ? ' · ' : ''}
                    {business.trade_license ? `Trade Lic: ${business.trade_license}` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className={isThermal ? 'mt-2 w-full border-t border-dashed border-slate-300 pt-2' : 'text-right'}>
              <p className={`${isThermal ? 'text-xs' : 'text-base'} font-bold uppercase tracking-wide text-[#0A7B9C]`}>
                {lang === 'bn' ? 'বিক্রয় চালান' : 'SALES INVOICE'}
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                {sale.invoice_no}
              </p>
              <p className="text-[11px] text-slate-600">
                {formatDateTime(sale.sold_at, lang, numeralFormat)}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-700">
                {labelOf(SALE_STATUS_LABELS, sale.status, lang)} ·{' '}
                {labelOf(PAYMENT_STATUS_LABELS, sale.payment_status, lang)}
              </p>
            </div>
          </div>

          {/* Customer Block */}
          <div
            className={`${
              isThermal
                ? 'border-b border-dashed border-slate-400 py-2'
                : 'flex items-start justify-between border-b border-slate-200 py-4 text-xs'
            }`}
          >
            <div>
              <span className="font-semibold text-slate-500">
                {lang === 'bn' ? 'ক্রেতা:' : 'Bill To:'}{' '}
              </span>
              <span className="font-semibold text-slate-900">{sale.customer_name_snapshot}</span>
              {sale.customer_phone_snapshot && (
                <p className="font-mono text-[11px] text-slate-600">
                  {sale.customer_phone_snapshot}
                </p>
              )}
              {sale.customer_address_snapshot && (
                <p className="text-[11px] text-slate-600">{sale.customer_address_snapshot}</p>
              )}
            </div>
            {sale.notes && !isThermal && (
              <div className="max-w-xs text-right text-[11px] text-slate-600">
                <span className="font-semibold">{lang === 'bn' ? 'নোট:' : 'Note:'} </span>
                {sale.notes}
              </div>
            )}
          </div>

          {/* Items Table */}
          {isThermal ? (
            <div className="divide-y divide-dashed divide-slate-300 border-b border-dashed border-slate-400 py-1">
              {items.map((it) => (
                <div key={it.id} className="py-1.5">
                  <div className="flex justify-between gap-2 font-medium text-slate-900">
                    <span className="break-words">
                      {it.product_name_snapshot}
                      {it.variant_name_snapshot ? ` (${it.variant_name_snapshot})` : ''}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {formatMoneyPaisa(it.line_total_paisa, numeralFormat)}
                    </span>
                  </div>
                  <div className="flex justify-between font-mono text-[10px] tabular-nums text-slate-600">
                    <span>
                      {formatMilliQty(it.quantity_milli, numeralFormat)} {it.unit_symbol_snapshot} ×{' '}
                      {formatMoneyPaisa(it.unit_price_paisa, numeralFormat)}
                    </span>
                    {it.discount_paisa > 0 && (
                      <span>-{formatMoneyPaisa(it.discount_paisa, numeralFormat)}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <table className="mt-4 w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-50 text-left text-slate-700">
                  <th className="px-2 py-2 font-semibold">#</th>
                  <th className="px-2 py-2 font-semibold">
                    {lang === 'bn' ? 'পণ্যের বিবরণ' : 'Item'}
                  </th>
                  <th className="px-2 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'পরিমাণ' : 'Qty'}
                  </th>
                  <th className="px-2 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'দর' : 'Unit Price'}
                  </th>
                  <th className="px-2 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'ছাড়' : 'Discount'}
                  </th>
                  <th className="px-2 py-2 text-right font-semibold">
                    {lang === 'bn' ? 'মোট' : 'Total'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((it, idx) => (
                  <tr key={it.id}>
                    <td className="px-2 py-2 font-mono tabular-nums text-slate-500">{idx + 1}</td>
                    <td className="px-2 py-2">
                      <p className="font-medium text-slate-900">
                        {it.product_name_snapshot}
                        {it.variant_name_snapshot ? ` — ${it.variant_name_snapshot}` : ''}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">{it.sku_snapshot}</p>
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">
                      {formatMilliQty(it.quantity_milli, numeralFormat)} {it.unit_symbol_snapshot}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums">
                      {formatMoneyPaisa(it.unit_price_paisa, numeralFormat)}
                    </td>
                    <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-600">
                      {it.discount_paisa > 0
                        ? formatMoneyPaisa(it.discount_paisa, numeralFormat)
                        : '—'}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-semibold tabular-nums">
                      {formatMoneyPaisa(it.line_total_paisa, numeralFormat)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Totals Summary */}
          <div
            className={`${
              isThermal ? 'mt-2 space-y-1' : 'ml-auto mt-5 w-full max-w-xs space-y-1.5 text-xs'
            }`}
          >
            <div className="flex justify-between text-slate-700">
              <span>{lang === 'bn' ? 'সাবটোটাল' : 'Subtotal'}</span>
              <span className="font-mono tabular-nums">
                {formatMoneyPaisa(sale.subtotal_paisa, numeralFormat)}
              </span>
            </div>
            {sale.item_discount_paisa > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>{lang === 'bn' ? 'পণ্যের ছাড়' : 'Item Discount'}</span>
                <span className="font-mono tabular-nums">
                  -{formatMoneyPaisa(sale.item_discount_paisa, numeralFormat)}
                </span>
              </div>
            )}
            {sale.overall_discount_paisa > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>{lang === 'bn' ? 'সামগ্রিক ছাড়' : 'Overall Discount'}</span>
                <span className="font-mono tabular-nums">
                  -{formatMoneyPaisa(sale.overall_discount_paisa, numeralFormat)}
                </span>
              </div>
            )}
            {sale.vat_paisa > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>
                  {business.tax_label || 'VAT'} ({(sale.tax_rate_bps / 100).toFixed(sale.tax_rate_bps % 100 === 0 ? 0 : 2)}%{sale.tax_mode === 'INCLUSIVE' ? (lang === 'bn' ? ' অন্ত.' : ' incl.') : ''})
                </span>
                <span className="font-mono tabular-nums">
                  {formatMoneyPaisa(sale.vat_paisa, numeralFormat)}
                </span>
              </div>
            )}
            {sale.additional_charges_paisa > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>{lang === 'bn' ? 'অতিরিক্ত চার্জ' : 'Additional Charges'}</span>
                <span className="font-mono tabular-nums">
                  {formatMoneyPaisa(sale.additional_charges_paisa, numeralFormat)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-400 pt-1.5 font-bold text-slate-900">
              <span>{lang === 'bn' ? 'সর্বমোট বিল' : 'Grand Total'}</span>
              <span className="font-mono tabular-nums">
                {formatMoneyPaisa(sale.total_paisa, numeralFormat)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatMoneyPaisa(sale.paid_paisa, numeralFormat)}
              </span>
            </div>
            <div className="flex justify-between text-red-700">
              <span>{lang === 'bn' ? 'বাকি' : 'Due'}</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatMoneyPaisa(sale.due_paisa, numeralFormat)}
              </span>
            </div>
          </div>

          {/* Payment History */}
          {payments.length > 0 && (
            <div
              className={`mt-4 border-t ${
                isThermal ? 'border-dashed border-slate-400 pt-2' : 'border-slate-200 pt-3 text-[11px]'
              }`}
            >
              <p className="mb-1 font-semibold text-slate-700">
                {lang === 'bn' ? 'পেমেন্ট বিবরণ' : 'Payment History'}
              </p>
              <div className="space-y-0.5">
                {payments.map((pm) => (
                  <div key={pm.id} className="flex justify-between gap-2 text-slate-600">
                    <span className="truncate">
                      {labelOf(PAYMENT_METHOD_LABELS, pm.method, lang)}
                      {pm.is_reversal === 1
                        ? lang === 'bn'
                          ? ' (রিভার্স)'
                          : ' (Reversal)'
                        : pm.is_reversed === 1
                          ? lang === 'bn'
                            ? ' (বাতিল)'
                            : ' (Reversed)'
                          : ''}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {pm.direction === 'OUT' ? '-' : ''}৳{paisaToInputTaka(pm.amount_paisa)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div
            className={`mt-6 border-t ${
              isThermal
                ? 'border-dashed border-slate-400 pt-2 text-center'
                : 'border-slate-200 pt-4'
            }`}
          >
            {termsText && (
              <p className="mb-2 text-[10px] leading-relaxed text-slate-500">{termsText}</p>
            )}
            <div className={isThermal ? 'text-center' : 'flex items-end justify-between gap-4'}>
              <p className="text-[11px] font-medium text-slate-700">
                {footerText ||
                  (lang === 'bn'
                    ? 'আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ।'
                    : 'Thank you for shopping with us.')}
              </p>
              {!isThermal && (
                <div className="border-t border-slate-400 px-6 pt-1 text-[11px] text-slate-600">
                  {lang === 'bn' ? 'কর্তৃপক্ষের স্বাক্ষর' : 'Authorized Signature'}
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-[9px] text-slate-400">
              OTS Business Desk · Offline Invoice
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
