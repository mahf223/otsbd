import React from 'react';
import { Eye, Pencil, Printer } from 'lucide-react';
import { formatDateTime, formatMoneyPaisa } from '../../i18n/translations';
import { labelOf, PAYMENT_STATUS_LABELS, SALE_STATUS_LABELS } from '../../lib/phase3-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { SaleRow } from '../../types/phase3';

interface SalesTableProps {
  sales: SaleRow[];
  lang: Language;
  numeralFormat: NumeralFormat;
  onView: (saleId: number) => void;
  onPrint: (saleId: number) => void;
  onEditDraft?: (saleId: number) => void;
}

export function SalesTable({
  sales,
  lang,
  numeralFormat,
  onView,
  onPrint,
  onEditDraft,
}: SalesTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <th className="px-4 py-3">{lang === 'bn' ? 'চালান নং' : 'Invoice #'}</th>
            <th className="px-4 py-3">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
            <th className="px-4 py-3">{lang === 'bn' ? 'ক্রেতা' : 'Customer'}</th>
            <th className="px-4 py-3">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
            <th className="px-4 py-3 text-right">{lang === 'bn' ? 'মোট বিল' : 'Total'}</th>
            <th className="px-4 py-3 text-right">{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</th>
            <th className="px-4 py-3 text-right">{lang === 'bn' ? 'বাকি' : 'Due'}</th>
            <th className="px-4 py-3 text-right">{lang === 'bn' ? 'কার্যক্রম' : 'Actions'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {sales.map((s) => {
            const st = SALE_STATUS_LABELS[s.status];
            const pm = PAYMENT_STATUS_LABELS[s.payment_status];
            return (
              <tr
                key={s.id}
                className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
              >
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onView(s.id)}
                    className="font-mono text-xs font-semibold text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
                  >
                    {s.invoice_no}
                  </button>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                  {formatDateTime(s.sold_at, lang, numeralFormat)}
                </td>
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {s.customer_name_snapshot}
                  </p>
                  {s.customer_phone_snapshot && (
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {s.customer_phone_snapshot}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-xs font-medium">
                  <span className={st.colorClass}>{labelOf(SALE_STATUS_LABELS, s.status, lang)}</span>
                  <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                  <span className={pm.colorClass}>
                    {labelOf(PAYMENT_STATUS_LABELS, s.payment_status, lang)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoneyPaisa(s.total_paisa, numeralFormat)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatMoneyPaisa(s.paid_paisa, numeralFormat)}
                </td>
                <td
                  className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                    s.due_paisa > 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {formatMoneyPaisa(s.due_paisa, numeralFormat)}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onView(s.id)}
                      title={lang === 'bn' ? 'বিস্তারিত দেখুন' : 'View details'}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint(s.id)}
                      title={lang === 'bn' ? 'চালান প্রিন্ট' : 'Print invoice'}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <Printer className="h-4 w-4" />
                    </button>
                    {s.status === 'DRAFT' && onEditDraft && (
                      <button
                        type="button"
                        onClick={() => onEditDraft(s.id)}
                        title={lang === 'bn' ? 'POS-এ সম্পাদনা' : 'Edit draft in POS'}
                        className="rounded-lg p-1.5 text-[#0A7B9C] hover:bg-sky-50 dark:text-[#1FBBE8] dark:hover:bg-sky-950/40 cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
