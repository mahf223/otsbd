import React, { useCallback, useEffect, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import { Download, Plus, Search } from 'lucide-react';
import { formatMoneyPaisa, toLocalDigits } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { phase3Api } from '../../lib/phase3-api';
import {
  AlertBanner,
  EmptyState,
  inputBaseClass,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { InvoicePreviewModal } from './InvoicePreviewModal';
import { SaleDetailModal } from './SaleDetailModal';
import { SalesTable } from './SalesTable';
import type { Language, NumeralFormat } from '../../types/app';
import type { SaleDetail, SalesListResult } from '../../types/phase3';

interface SalesModuleProps {
  lang: Language;
  numeralFormat: NumeralFormat;
  onNewSale: () => void;
  onEditDraftInPos: (saleId: number) => void;
  onDataChanged: () => void;
}

export function SalesModule({
  lang,
  numeralFormat,
  onNewSale,
  onEditDraftInPos,
  onDataChanged,
}: SalesModuleProps) {
  const [data, setData] = useState<SalesListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [selectedDetail, setSelectedDetail] = useState<SaleDetail | null>(null);
  const [printDetail, setPrintDetail] = useState<SaleDetail | null>(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await phase3Api.listSales({
        q: q.trim() || undefined,
        status: status || undefined,
        payment_status: paymentStatus || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        limit: 20,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'চালানের তালিকা লোড করা যায়নি।'
            : 'Failed to load sales.'
      );
    } finally {
      setLoading(false);
    }
  }, [q, status, paymentStatus, dateFrom, dateTo, page, lang]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      loadSales();
    }, 150);
    return () => window.clearTimeout(t);
  }, [loadSales]);

  const openDetail = async (saleId: number) => {
    try {
      const detail = await phase3Api.getSale(saleId);
      setSelectedDetail(detail);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'চালানের তথ্য লোড করা যায়নি।'
            : 'Failed to load invoice details.'
      );
    }
  };

  const openPrint = async (saleId: number) => {
    try {
      const detail = await phase3Api.getSale(saleId);
      setPrintDetail(detail);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'চালান প্রিন্ট প্রিভিউ লোড করা যায়নি।'
            : 'Failed to load invoice preview.'
      );
    }
  };

  const setPresetRange = (preset: 'all' | 'today' | 'month') => {
    const today = new Date().toISOString().slice(0, 10);
    if (preset === 'today') {
      setDateFrom(today);
      setDateTo(today);
    } else if (preset === 'month') {
      setDateFrom(`${today.slice(0, 7)}-01`);
      setDateTo(today);
    } else {
      setDateFrom('');
      setDateTo('');
    }
    setPage(1);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'বিক্রয় ও চালান তালিকা' : 'Sales & Invoices'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'সকল খসড়া, পোস্টকৃত ও বাতিলকৃত বিক্রয় চালান এবং বকেয়া আদায়।'
              : 'Search, inspect, print, collect dues, and reverse posted invoices.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void downloadWithAuth('/api/csv/sales/export', 'ots_sales.csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {lang === 'bn' ? 'CSV রপ্তানি' : 'Export CSV'}
          </button>
          <PrimaryButton type="button" onClick={onNewSale}>
            <Plus className="h-4 w-4" />
            {lang === 'bn' ? 'নতুন বিক্রয় (POS)' : 'New Sale (POS)'}
          </PrimaryButton>
        </div>
      </div>

      {/* Summary Strip */}
      {data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'পোস্টকৃত মোট বিক্রয়' : 'Posted Sales Total'}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoneyPaisa(data.totals.total_sales_paisa, numeralFormat)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'মোট আদায়' : 'Total Collected'}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatMoneyPaisa(data.totals.total_paid_paisa, numeralFormat)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'মোট বকেয়া' : 'Total Due'}
            </p>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {formatMoneyPaisa(data.totals.total_due_paisa, numeralFormat)}
            </p>
          </div>
        </div>
      )}

      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

      <SectionCard>
        {/* Filter Controls */}
        <div className="mb-4 flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  lang === 'bn'
                    ? 'চালান নং, ক্রেতার নাম বা ফোন...'
                    : 'Search invoice #, customer or phone...'
                }
                className={`${inputBaseClass} pl-9`}
              />
            </div>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className={inputBaseClass}
            >
              <option value="">{lang === 'bn' ? 'সব অবস্থা' : 'All Statuses'}</option>
              <option value="CONFIRMED">{lang === 'bn' ? 'পোস্টকৃত' : 'Posted'}</option>
              <option value="DRAFT">{lang === 'bn' ? 'খসড়া' : 'Draft'}</option>
              <option value="CANCELLED">{lang === 'bn' ? 'বাতিল' : 'Cancelled'}</option>
            </select>

            <select
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className={inputBaseClass}
            >
              <option value="">{lang === 'bn' ? 'সব পেমেন্ট' : 'All Payment Status'}</option>
              <option value="PAID">{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</option>
              <option value="PARTIAL">{lang === 'bn' ? 'আংশিক' : 'Partial'}</option>
              <option value="UNPAID">{lang === 'bn' ? 'বকেয়া' : 'Unpaid'}</option>
            </select>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPresetRange('today')}
                className="flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'bn' ? 'আজ' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => setPresetRange('month')}
                className="flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'bn' ? 'এই মাস' : 'Month'}
              </button>
              <button
                type="button"
                onClick={() => setPresetRange('all')}
                className="flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {lang === 'bn' ? 'সব' : 'All'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{lang === 'bn' ? 'তারিখ সীমা:' : 'Date range:'}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
            <span>—</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            />
          </div>
        </div>

        {/* Table */}
        {loading && !data ? (
          <LoadingSkeleton rows={5} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title={lang === 'bn' ? 'কোনো চালান পাওয়া যায়নি' : 'No sales invoices found'}
            description={
              lang === 'bn'
                ? 'নতুন বিক্রয় সম্পন্ন করতে POS স্ক্রিনে যান।'
                : 'Open the POS screen to create your first sale.'
            }
            action={
              <PrimaryButton type="button" onClick={onNewSale}>
                <Plus className="h-4 w-4" />
                {lang === 'bn' ? 'POS খুলুন' : 'Open POS'}
              </PrimaryButton>
            }
          />
        ) : (
          <>
            <SalesTable
              sales={data.items}
              lang={lang}
              numeralFormat={numeralFormat}
              onView={openDetail}
              onPrint={openPrint}
              onEditDraft={onEditDraftInPos}
            />

            {data.total_pages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span>
                  {lang === 'bn' ? 'পৃষ্ঠা' : 'Page'}{' '}
                  {toLocalDigits(data.page, numeralFormat)} /{' '}
                  {toLocalDigits(data.total_pages, numeralFormat)} (
                  {toLocalDigits(data.total, numeralFormat)})
                </span>
                <div className="flex gap-2">
                  <SecondaryButton
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 text-xs"
                  >
                    {lang === 'bn' ? 'পূর্ববর্তী' : 'Prev'}
                  </SecondaryButton>
                  <SecondaryButton
                    type="button"
                    disabled={page >= data.total_pages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1 text-xs"
                  >
                    {lang === 'bn' ? 'পরবর্তী' : 'Next'}
                  </SecondaryButton>
                </div>
              </div>
            )}
          </>
        )}
      </SectionCard>

      <SaleDetailModal
        detail={selectedDetail}
        lang={lang}
        numeralFormat={numeralFormat}
        onClose={() => setSelectedDetail(null)}
        onUpdated={(next) => {
          setSelectedDetail(next);
          loadSales();
          onDataChanged();
        }}
        onPrint={(d) => setPrintDetail(d)}
        onEditDraft={(saleId) => {
          setSelectedDetail(null);
          onEditDraftInPos(saleId);
        }}
      />

      <InvoicePreviewModal
        detail={printDetail}
        lang={lang}
        numeralFormat={numeralFormat}
        onClose={() => setPrintDetail(null)}
      />
    </div>
  );
}
