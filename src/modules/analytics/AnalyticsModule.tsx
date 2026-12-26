import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertBanner,
  EmptyState,
  FormField,
  inputBaseClass,
  LoadingSkeleton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { formatInteger, formatMoneyPaisa } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { PAYMENT_METHOD_LABELS, labelOf } from '../../lib/phase3-api';
import { phase5Api, type AnalyticsResponse } from '../../lib/phase5-api';
import type { Language, NumeralFormat } from '../../types/app';

const CHART_COLORS = ['#0A7B9C', '#1FBBE8', '#10B981', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6', '#64748B'];

const PRESETS: Array<{ id: string; bn: string; en: string }> = [
  { id: 'today', bn: 'আজ', en: 'Today' },
  { id: 'yesterday', bn: 'গতকাল', en: 'Yesterday' },
  { id: 'this_week', bn: 'এই সপ্তাহ', en: 'This Week' },
  { id: 'this_month', bn: 'এই মাস', en: 'This Month' },
  { id: 'last_month', bn: 'গত মাস', en: 'Last Month' },
  { id: 'this_year', bn: 'এই বছর', en: 'This Year' },
  { id: 'custom', bn: 'কাস্টম', en: 'Custom' },
];

export function AnalyticsModule({
  lang,
  numeralFormat: nf,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
}) {
  const [preset, setPreset] = useState('this_month');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await phase5Api.getAnalytics({
        preset: preset === 'custom' ? undefined : preset,
        date_from: preset === 'custom' ? dateFrom || undefined : undefined,
        date_to: preset === 'custom' ? dateTo || undefined : undefined,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'বিশ্লেষণ তথ্য লোড করা যায়নি।'
            : 'Failed to load analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, [preset, dateFrom, dateTo, lang]);

  useEffect(() => {
    load();
  }, [load]);

  const moneyTick = (paisa: number) => `৳${Math.round(paisa / 100)}`;
  const moneyTooltipFormatter = (v: unknown) =>
    formatMoneyPaisa(Number(Array.isArray(v) ? v[0] : (v ?? 0)), nf);

  return (
    <div className="space-y-6">
      {/* Date Filter Bar */}
      <SectionCard
        title={lang === 'bn' ? 'ব্যবসার বিশ্লেষণ (Analytics Dashboard)' : 'Business Analytics Dashboard'}
        subtitle={
          lang === 'bn'
            ? 'সকল গ্রাফ ও সূচক সরাসরি স্থানীয় SQLite লেনদেন থেকে হিসাবকৃত (সম্পূর্ণ অফলাইন)।'
            : 'All charts and KPIs are computed directly from local SQLite records (100% offline).'
        }
        action={
          <SecondaryButton type="button" onClick={load} className="text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </SecondaryButton>
        }
      >
        <div className="flex flex-wrap items-end gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                preset === p.id
                  ? 'border-[#0A7B9C] bg-[#0A7B9C] text-white dark:border-[#1FBBE8] dark:bg-[#1FBBE8] dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {lang === 'bn' ? p.bn : p.en}
            </button>
          ))}
          {preset === 'custom' && (
            <div className="flex gap-2">
              <FormField label={lang === 'bn' ? 'হতে' : 'From'}>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputBaseClass} />
              </FormField>
              <FormField label={lang === 'bn' ? 'পর্যন্ত' : 'To'}>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputBaseClass} />
              </FormField>
            </div>
          )}
        </div>
      </SectionCard>

      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

      {data?.data_limitation_bn && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{lang === 'bn' ? data.data_limitation_bn : data.data_limitation_en}</span>
        </div>
      )}

      {loading || !data ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <>
          {/* 9 KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { bn: 'মোট বিক্রয়', en: 'Total Sales', val: formatMoneyPaisa(data.kpis.total_sales_paisa, nf) },
              { bn: 'নিট রাজস্ব', en: 'Net Revenue', val: formatMoneyPaisa(data.kpis.net_revenue_paisa, nf) },
              { bn: 'মোট লাভ', en: 'Gross Profit', val: formatMoneyPaisa(data.kpis.gross_profit_paisa, nf) },
              { bn: 'নিট লাভ', en: 'Net Profit', val: formatMoneyPaisa(data.kpis.net_profit_paisa, nf) },
              { bn: 'মোট ব্যয়', en: 'Total Expenses', val: formatMoneyPaisa(data.kpis.total_expenses_paisa, nf) },
              { bn: 'ক্রেতা পাওনা (বাকি)', en: 'Customer Due', val: formatMoneyPaisa(data.kpis.customer_due_paisa, nf) },
              { bn: 'সরবরাহকারী দেনা', en: 'Supplier Due', val: formatMoneyPaisa(data.kpis.supplier_due_paisa, nf) },
              { bn: 'ইনভেন্টরি মূল্য (WAC)', en: 'Inventory Value', val: formatMoneyPaisa(data.kpis.inventory_value_paisa, nf) },
              { bn: 'মোট চালান সংখ্যা', en: 'Total Invoices', val: formatInteger(data.kpis.total_invoices, nf) },
            ].map((k) => (
              <div
                key={k.en}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">{lang === 'bn' ? k.bn : k.en}</div>
                <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                  {k.val}
                </div>
              </div>
            ))}
          </div>

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* 1. Sales Trend */}
            <SectionCard title={lang === 'bn' ? 'বিক্রয়ের প্রবণতা' : 'Sales Trend'}>
              {data.charts.sales_trend.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো বিক্রয় তথ্য নেই' : 'No sales data'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.charts.sales_trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={moneyTick} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Area type="monotone" dataKey="sales_paisa" name={lang === 'bn' ? 'বিক্রয়' : 'Sales'} stroke="#0A7B9C" fill="#1FBBE8" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 2. Revenue vs Expense */}
            <SectionCard title={lang === 'bn' ? 'আয় বনাম ব্যয়' : 'Revenue vs Expenses'}>
              {data.charts.revenue_vs_expense.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো তথ্য নেই' : 'No data available'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.revenue_vs_expense}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={moneyTick} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Legend />
                      <Bar dataKey="revenue_paisa" name={lang === 'bn' ? 'আয়' : 'Revenue'} fill="#10B981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expense_paisa" name={lang === 'bn' ? 'ব্যয়' : 'Expense'} fill="#EF4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 3. Profit Trend */}
            <SectionCard title={lang === 'bn' ? 'লাভের প্রবণতা' : 'Profit Trend'}>
              {data.charts.profit_trend.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো তথ্য নেই' : 'No data available'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.charts.profit_trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={moneyTick} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Line type="monotone" dataKey="profit_paisa" name={lang === 'bn' ? 'লাভ' : 'Profit'} stroke="#6366F1" strokeWidth={2.5} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 4. Monthly Sales Comparison */}
            <SectionCard title={lang === 'bn' ? 'মাসিক বিক্রয় তুলনা' : 'Monthly Sales Comparison'}>
              {data.charts.monthly_comparison.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো মাসিক বিক্রয় নেই' : 'No monthly sales'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.monthly_comparison}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tickFormatter={moneyTick} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Bar dataKey="sales_paisa" name={lang === 'bn' ? 'বিক্রয়' : 'Sales'} fill="#0A7B9C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 5. Category-wise Sales */}
            <SectionCard title={lang === 'bn' ? 'ক্যাটাগরিভিত্তিক বিক্রয়' : 'Category-wise Sales'}>
              {data.charts.category_sales.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো তথ্য নেই' : 'No category data'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.charts.category_sales}
                        dataKey="sales_paisa"
                        nameKey={lang === 'bn' ? 'name_bn' : 'name_en'}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {data.charts.category_sales.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 6. Top-Selling Products */}
            <SectionCard title={lang === 'bn' ? 'সর্বোচ্চ বিক্রীত পণ্য' : 'Top-Selling Products'}>
              {data.charts.top_products.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো বিক্রীত পণ্য নেই' : 'No product sales'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.top_products} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tickFormatter={moneyTick} tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey={lang === 'bn' ? 'name_bn' : 'name_en'} width={110} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Bar dataKey="sales_paisa" name={lang === 'bn' ? 'বিক্রয়' : 'Sales'} fill="#1FBBE8" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 7. Payment Method Distribution */}
            <SectionCard title={lang === 'bn' ? 'পেমেন্ট পদ্ধতি বিভাজন' : 'Payment Method Distribution'}>
              {data.charts.payment_distribution.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো পেমেন্ট নেই' : 'No payment data'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.charts.payment_distribution.map((p) => ({
                          ...p,
                          label: PAYMENT_METHOD_LABELS[p.method as keyof typeof PAYMENT_METHOD_LABELS]
                            ? labelOf(PAYMENT_METHOD_LABELS, p.method as keyof typeof PAYMENT_METHOD_LABELS, lang)
                            : p.method,
                        }))}
                        dataKey="amount_paisa"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {data.charts.payment_distribution.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 8. Expense Category Distribution */}
            <SectionCard title={lang === 'bn' ? 'খাতভিত্তিক ব্যয় বিভাজন' : 'Expense Category Distribution'}>
              {data.charts.expense_categories.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো ব্যয়ের তথ্য নেই' : 'No expense data'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.expense_categories}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey={lang === 'bn' ? 'name_bn' : 'name_en'} tick={{ fontSize: 10 }} />
                      <YAxis tickFormatter={moneyTick} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={moneyTooltipFormatter} />
                      <Bar dataKey="amount_paisa" name={lang === 'bn' ? 'ব্যয়' : 'Expense'} fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* 9. Inventory Status */}
            <SectionCard title={lang === 'bn' ? 'ইনভেন্টরি স্টক অবস্থা' : 'Inventory Status Breakdown'}>
              {data.charts.inventory_status.length === 0 ? (
                <EmptyState title={lang === 'bn' ? 'কোনো সক্রিয় পণ্য নেই' : 'No active products'} description="" />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.charts.inventory_status}
                        dataKey="count"
                        nameKey={lang === 'bn' ? 'name_bn' : 'name_en'}
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {data.charts.inventory_status.map((item, i) => (
                          <Cell
                            key={i}
                            fill={
                              item.key === 'IN_STOCK'
                                ? '#10B981'
                                : item.key === 'LOW_STOCK'
                                  ? '#F59E0B'
                                  : '#EF4444'
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}
