import React from 'react';
import { ArrowRight, Database, Package, Receipt, Settings, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  EmptyState,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import {
  BUSINESS_TYPE_LABELS,
  DOC_TYPE_LABELS,
  formatBytes,
  formatDateTime,
  formatInteger,
  formatMoneyPaisa,
  toLocalDigits,
} from '../../i18n/translations';
import { formatMilliQty } from '../../lib/phase2-api';
import { labelOf, PAYMENT_STATUS_LABELS, SALE_STATUS_LABELS } from '../../lib/phase3-api';
import type { DashboardSummary, Language, NavModuleId } from '../../types/app';

export function DashboardModule({
  summary,
  lang,
  onNavigate,
  onRefresh,
}: {
  summary: DashboardSummary;
  lang: Language;
  onNavigate: (id: NavModuleId) => void;
  onRefresh: () => void;
}) {
  const { profile, metrics, database, sequences, recent_audit, recent_products, sales, phase4 } = summary;
  const nf = profile.numeral_format;

  const todaySalesPaisa = sales?.today.today_sales_paisa ?? metrics.today_sales_paisa;
  const todayCollectedPaisa =
    sales?.today.today_collected_payments_paisa ?? sales?.today.today_paid_paisa ?? 0;
  const todayDuePaisa = sales?.today.today_due_paisa ?? 0;
  const todayInvoices = sales?.today.today_invoice_count ?? metrics.today_invoice_count;

  const monthSalesPaisa = sales?.month?.month_sales_paisa ?? 0;
  const monthCollectedPaisa = sales?.month?.month_collected_payments_paisa ?? 0;
  const monthInvoices = sales?.month?.month_invoice_count ?? 0;

  const paidCount = sales?.counts.paid_invoices ?? 0;
  const partialCount = sales?.counts.partial_invoices ?? 0;
  const unpaidCount = sales?.counts.unpaid_invoices ?? 0;
  const recentSales = sales?.recent_sales ?? [];
  const recentInvoices = sales?.recent_invoices ?? [];
  const monthlyChartData = (sales?.monthly_series ?? []).map((row) => ({
    month: row.month,
    sales: Number((row.sales_paisa / 100).toFixed(2)),
    paid: Number((row.paid_paisa / 100).toFixed(2)),
  }));

  const salesKpis = [
    {
      label: lang === 'bn' ? 'আজকের মোট বিক্রয় (আয়)' : "Today's Sales Revenue",
      value: formatMoneyPaisa(todaySalesPaisa, nf),
      sub:
        lang === 'bn'
          ? `${formatInteger(todayInvoices, nf)} টি পোস্টকৃত চালান`
          : `${formatInteger(todayInvoices, nf)} posted invoices`,
      action: () => onNavigate('invoices'),
    },
    {
      label: lang === 'bn' ? 'আজকের আদায়কৃত পেমেন্ট' : "Today's Collected Payments",
      value: formatMoneyPaisa(todayCollectedPaisa, nf),
      sub:
        lang === 'bn'
          ? `বিক্রয় আয় থেকে পৃথক · নগদ/ব্যাংক/MFS`
          : `Actual ledger receipts (excl. reversals)`,
      action: () => onNavigate('invoices'),
    },
    {
      label: lang === 'bn' ? 'আজকের বাকি বিক্রয়' : "Today's Due Sales",
      value: formatMoneyPaisa(todayDuePaisa, nf),
      sub:
        lang === 'bn'
          ? `আংশিক ${formatInteger(partialCount, nf)} · বকেয়া ${formatInteger(unpaidCount, nf)}`
          : `Partial ${formatInteger(partialCount, nf)} · Unpaid ${formatInteger(unpaidCount, nf)}`,
      action: () => onNavigate('invoices'),
    },
    {
      label: lang === 'bn' ? 'চলতি মাসের মোট বিক্রয়' : 'Total Sales This Month',
      value: formatMoneyPaisa(monthSalesPaisa, nf),
      sub:
        lang === 'bn'
          ? `${formatInteger(monthInvoices, nf)} চালান · আদায় ${formatMoneyPaisa(monthCollectedPaisa, nf)}`
          : `${formatInteger(monthInvoices, nf)} invoices · Collected ${formatMoneyPaisa(monthCollectedPaisa, nf)}`,
      action: () => onNavigate('invoices'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Shop Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? `${BUSINESS_TYPE_LABELS[profile.business_type].bn} · বিক্রয় ও POS সক্রিয়`
              : `${BUSINESS_TYPE_LABELS[profile.business_type].en} · Sales & POS Active`}
          </div>
          <h2 className="truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {lang === 'bn'
              ? profile.shop_name_bn || 'আপনার দোকান'
              : profile.shop_name_en || profile.shop_name_bn || 'Your Business'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {profile.owner_name}
            {profile.phone ? ` · ${profile.phone}` : ''}
            {profile.district ? ` · ${profile.district}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SecondaryButton type="button" onClick={() => onNavigate('settings')}>
            <Settings className="h-4 w-4" />
            <span>{lang === 'bn' ? 'সেটিংস' : 'Settings'}</span>
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => onNavigate('products')}>
            <Package className="h-4 w-4" />
            <span>{lang === 'bn' ? 'পণ্য' : 'Products'}</span>
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => onNavigate('pos')}>
            <Receipt className="h-4 w-4" />
            <span>{lang === 'bn' ? 'নতুন বিক্রয় (POS)' : 'New Sale (POS)'}</span>
          </PrimaryButton>
        </div>
      </div>

      {/* Real SQLite Sales & Catalog KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {salesKpis.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={item.action}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-colors hover:border-[#0A7B9C]/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-[#1FBBE8]/50 cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {item.label}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.sub}</div>
          </button>
        ))}
      </div>

      {/* Phase 4 Inventory & Financial KPI Row */}
      {phase4 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-colors hover:border-[#0A7B9C]/50 dark:border-slate-800 dark:bg-slate-900 cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'মোট স্টক মূল্য (WAC)' : 'Total Stock Value'}
            </div>
            <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoneyPaisa(phase4.inventory.total_stock_value_paisa, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `কম স্টক ${formatInteger(phase4.inventory.low_stock_count, nf)} · শেষ ${formatInteger(phase4.inventory.out_of_stock_count, nf)}`
                : `Low ${formatInteger(phase4.inventory.low_stock_count, nf)} · Out ${formatInteger(phase4.inventory.out_of_stock_count, nf)}`}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cashbook')}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-colors hover:border-[#0A7B9C]/50 dark:border-slate-800 dark:bg-slate-900 cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'আজকের অন্যান্য আয় ও ব্যয়' : "Today's Income & Expense"}
            </div>
            <div className="mt-1.5 font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              +{formatMoneyPaisa(phase4.financial.today_income_paisa, nf)}
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-red-600 dark:text-red-400">
              -{formatMoneyPaisa(phase4.financial.today_expense_paisa, nf)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cashbook')}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-colors hover:border-[#0A7B9C]/50 dark:border-slate-800 dark:bg-slate-900 cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'মোট নগদ/ব্যাংক/MFS জের' : 'Total Cash Balance'}
            </div>
            <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
              {formatMoneyPaisa(phase4.financial.total_cash_balance_paisa, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `আজকের ফেরত: ${formatMoneyPaisa(phase4.financial.today_returns_paisa, nf)}`
                : `Today returns: ${formatMoneyPaisa(phase4.financial.today_returns_paisa, nf)}`}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cashbook')}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition-colors hover:border-[#0A7B9C]/50 dark:border-slate-800 dark:bg-slate-900 cursor-pointer"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'চলতি মাসের আনুমানিক লাভ' : 'Est. Monthly Profit'}
            </div>
            <div
              className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
                phase4.financial.month_net_profit_paisa >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatMoneyPaisa(phase4.financial.month_net_profit_paisa, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `মোট লাভ (Gross): ${formatMoneyPaisa(phase4.financial.month_gross_profit_paisa, nf)}`
                : `Gross: ${formatMoneyPaisa(phase4.financial.month_gross_profit_paisa, nf)}`}
            </div>
          </button>
        </div>
      )}

      {/* Monthly Sales Chart + Recent Sales */}
      <div className="grid gap-6 lg:grid-cols-12">
        <SectionCard
          className="lg:col-span-7"
          title={lang === 'bn' ? 'মাসিক বিক্রয় ও আদায় (৳)' : 'Monthly Sales & Collection (৳)'}
          subtitle={
            lang === 'bn'
              ? 'শুধুমাত্র পোস্টকৃত বিক্রয় চালানের ভিত্তিতে।'
              : 'Based strictly on posted SQLite sales invoices.'
          }
          action={
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব চালান' : 'All Invoices'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {monthlyChartData.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'এখনও কোনো বিক্রয় তথ্য নেই' : 'No posted sales yet'}
              description={
                lang === 'bn'
                  ? 'POS থেকে প্রথম বিক্রয় সম্পন্ন হলে এখানে মাসিক চার্ট দেখা যাবে।'
                  : 'Complete your first sale in POS to see the monthly chart.'
              }
              action={
                <PrimaryButton type="button" onClick={() => onNavigate('pos')} className="text-xs">
                  {lang === 'bn' ? 'POS খুলুন' : 'Open POS'}
                </PrimaryButton>
              }
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(val: unknown) => `৳${Number(val ?? 0).toLocaleString('en-IN')}`}
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                    }}
                  />
                  <Bar
                    dataKey="sales"
                    name={lang === 'bn' ? 'মোট বিক্রয়' : 'Sales'}
                    fill="#0A7B9C"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="paid"
                    name={lang === 'bn' ? 'আদায়' : 'Paid'}
                    fill="#1FBBE8"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard
          className="lg:col-span-5"
          title={lang === 'bn' ? 'সাম্প্রতিক বিক্রয় চালান' : 'Recent Sales'}
          action={
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {recentSales.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'এখনও কোনো চালান তৈরি হয়নি' : 'No invoices yet'}
              description={
                lang === 'bn'
                  ? 'নতুন বিক্রয় সম্পন্ন করতে POS স্ক্রিন ব্যবহার করুন।'
                  : 'Create your first sale using the POS module.'
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {recentSales.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {s.invoice_no}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {s.customer_name_snapshot} ·{' '}
                      <span className={SALE_STATUS_LABELS[s.status].colorClass}>
                        {labelOf(SALE_STATUS_LABELS, s.status, lang)}
                      </span>{' '}
                      ·{' '}
                      <span className={PAYMENT_STATUS_LABELS[s.payment_status].colorClass}>
                        {labelOf(PAYMENT_STATUS_LABELS, s.payment_status, lang)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatMoneyPaisa(s.total_paisa, nf)}
                    </div>
                    {s.due_paisa > 0 && (
                      <div className="font-mono text-[10px] tabular-nums text-red-600 dark:text-red-400">
                        {lang === 'bn' ? 'বাকি' : 'Due'}: {formatMoneyPaisa(s.due_paisa, nf)}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Phase 4 Charts: Monthly Income vs Expense & Expense by Category */}
      {phase4 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            title={lang === 'bn' ? 'মাসিক অন্যান্য আয় বনাম ব্যয় (৳)' : 'Monthly Income vs Expense (৳)'}
            subtitle={lang === 'bn' ? 'পোস্টকৃত ক্যাশবুক এন্ট্রি থেকে।' : 'Strictly from posted cashbook entries.'}
          >
            {phase4.charts.monthly_income_expense.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'এখনও কোনো আয়/ব্যয় এন্ট্রি নেই' : 'No income/expense data yet'}
                description={lang === 'bn' ? 'আয় ও ব্যয় মডিউল থেকে এন্ট্রি যোগ করলে এখানে চার্ট দেখা যাবে।' : 'Add entries in Cashbook to view the chart.'}
              />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={phase4.charts.monthly_income_expense.map((r) => ({
                      month: r.month,
                      income: Number((r.income_paisa / 100).toFixed(2)),
                      expense: Number((r.expense_paisa / 100).toFixed(2)),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip formatter={(val: unknown) => `৳${Number(val ?? 0).toLocaleString('en-IN')}`} />
                    <Bar dataKey="income" name={lang === 'bn' ? 'আয়' : 'Income'} fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" name={lang === 'bn' ? 'ব্যয়' : 'Expense'} fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={lang === 'bn' ? 'ক্যাটাগরি অনুযায়ী ব্যয় (৳)' : 'Expense by Category (৳)'}
            subtitle={lang === 'bn' ? 'সর্বোচ্চ ব্যয়ের খাতসমূহ।' : 'Top operating expense categories.'}
          >
            {phase4.charts.expense_by_category.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'এখনও কোনো ব্যয় রেকর্ড নেই' : 'No expense data yet'}
                description={lang === 'bn' ? 'ব্যয় যুক্ত করলে এখানে খাতভিত্তিক হিসাব দেখা যাবে।' : 'Record expenses to see category breakdown.'}
              />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={phase4.charts.expense_by_category.map((r) => ({
                      name: lang === 'bn' ? r.name_bn : r.name_en || r.name_bn,
                      amount: Number((r.amount_paisa / 100).toFixed(2)),
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 24, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip formatter={(val: unknown) => `৳${Number(val ?? 0).toLocaleString('en-IN')}`} />
                    <Bar dataKey="amount" name={lang === 'bn' ? 'ব্যয়' : 'Expense'} fill="#0A7B9C" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* Recently Added Products & Recent Posted Invoices */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          title={lang === 'bn' ? 'সাম্প্রতিক পোস্টকৃত চালান' : 'Recent Invoices'}
          action={
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব চালান' : 'All Invoices'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {recentInvoices.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'এখনও কোনো পোস্টকৃত চালান নেই' : 'No posted invoices yet'}
              description={
                lang === 'bn'
                  ? 'বিক্রয় সম্পন্ন করার পর চালান এখানে দেখা যাবে।'
                  : 'Posted sales invoices will appear here.'
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {recentInvoices.map((inv) => (
                <li key={inv.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {inv.invoice_no}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {inv.customer_name_snapshot} ·{' '}
                      <span className={PAYMENT_STATUS_LABELS[inv.payment_status].colorClass}>
                        {labelOf(PAYMENT_STATUS_LABELS, inv.payment_status, lang)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoneyPaisa(inv.total_paisa, nf)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title={lang === 'bn' ? 'সম্প্রতি যুক্ত পণ্য' : 'Recently Added Products'}
          action={
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          {recent_products.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'এখনও কোনো পণ্য যুক্ত হয়নি' : 'No products yet'}
              description={
                lang === 'bn'
                  ? 'পণ্য ব্যবস্থাপনা থেকে প্রথম পণ্য যোগ করুন।'
                  : 'Add your first product from the Products module.'
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {recent_products.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {lang === 'bn' ? p.name_bn : p.name_en || p.name_bn}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {p.sku} · {formatMilliQty(p.stock_qty_milli, nf)}{' '}
                      {lang === 'bn' ? p.unit_symbol_bn : p.unit_symbol_en}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoneyPaisa(p.sale_price_paisa, nf)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title={lang === 'bn' ? 'পাওনা ও দেনা সারসংক্ষেপ' : 'Receivables & Payables'}
          action={
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'ক্রেতা তালিকা' : 'Customers'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট পাওনা (ক্রেতা)' : 'Total Receivable'}
              </div>
              <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
                {formatMoneyPaisa(metrics.total_receivables_paisa, nf)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {lang === 'bn'
                  ? `সক্রিয় ক্রেতা: ${formatInteger(metrics.active_customers, nf)}`
                  : `Active customers: ${formatInteger(metrics.active_customers, nf)}`}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'মোট দেনা (সরবরাহকারী)' : 'Total Payable'}
              </div>
              <div className="mt-1.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                {formatMoneyPaisa(metrics.total_payables_paisa, nf)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {lang === 'bn'
                  ? `সক্রিয় সরবরাহকারী: ${formatInteger(metrics.active_suppliers, nf)}`
                  : `Active suppliers: ${formatInteger(metrics.active_suppliers, nf)}`}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            <span>
              {lang === 'bn' ? 'পরিশোধিত' : 'Paid'}:{' '}
              <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatInteger(paidCount, nf)}
              </strong>
            </span>
            <span>
              {lang === 'bn' ? 'আংশিক' : 'Partial'}:{' '}
              <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                {formatInteger(partialCount, nf)}
              </strong>
            </span>
            <span>
              {lang === 'bn' ? 'বকেয়া' : 'Unpaid'}:{' '}
              <strong className="font-mono tabular-nums text-red-600 dark:text-red-400">
                {formatInteger(unpaidCount, nf)}
              </strong>
            </span>
          </div>
        </SectionCard>
      </div>

      {/* Document Series & Local Database Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title={lang === 'bn' ? 'ডকুমেন্ট নম্বর সিরিজ (SQLite)' : 'Document Number Series (SQLite)'}
          action={
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <span>{lang === 'bn' ? 'সম্পাদনা' : 'Configure'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'নথির ধরন' : 'Document Type'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'প্রিফিক্স' : 'Prefix'}</th>
                  <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'ইস্যুকৃত' : 'Issued'}</th>
                  <th className="pb-2.5 text-right">{lang === 'bn' ? 'পরবর্তী নমুনা' : 'Next Preview'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {sequences.map((seq) => (
                  <tr key={seq.doc_type} className="h-10">
                    <td className="pr-4 font-medium text-slate-800 dark:text-slate-200">
                      {lang === 'bn'
                        ? DOC_TYPE_LABELS[seq.doc_type].bn
                        : DOC_TYPE_LABELS[seq.doc_type].en}
                    </td>
                    <td className="pr-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {seq.prefix}
                    </td>
                    <td className="pr-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {formatInteger(seq.current_number, nf)}
                    </td>
                    <td className="text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {seq.next_preview}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title={lang === 'bn' ? 'স্থানীয় ডাটাবেস তথ্য' : 'Local Database Summary'}
          action={
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
            >
              <Database className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'যাচাই' : 'Inspect'}</span>
            </button>
          }
        >
          <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {[
              [lang === 'bn' ? 'স্কিমা সংস্করণ' : 'Schema Version', `Migration ${toLocalDigits(database.schema_version, nf)}`],
              [lang === 'bn' ? 'ফাইলের আকার' : 'File Size', formatBytes(database.file_size_bytes, nf)],
              [lang === 'bn' ? 'মোট একক' : 'Units', formatInteger(metrics.total_units, nf)],
              [lang === 'bn' ? 'মোট ব্যাকআপ' : 'Saved Backups', formatInteger(metrics.total_backups, nf)],
              [lang === 'bn' ? 'সর্বশেষ ব্যাকআপ' : 'Last Backup', formatDateTime(database.last_backup_at, lang, nf)],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
                <dd className="text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {val}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              {lang === 'bn' ? 'সব তথ্য আপনার কম্পিউটারেই নিরাপদে সংরক্ষিত।' : '100% offline local storage.'}
            </span>
          </div>
        </SectionCard>
      </div>

      {/* Recent Audit Logs */}
      <SectionCard
        title={lang === 'bn' ? 'সাম্প্রতিক অডিট ইতিহাস' : 'Recent Audit History'}
        action={
          <SecondaryButton type="button" onClick={onRefresh} className="px-3 py-1.5 text-xs">
            {lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
          </SecondaryButton>
        }
      >
        {recent_audit.length === 0 ? (
          <EmptyState
            title={lang === 'bn' ? 'এখনও কোনো অডিট লগ নেই' : 'No audit events yet'}
            description={
              lang === 'bn'
                ? 'পরিবর্তন ও লেনদেন সম্পন্ন হলে এখানে স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।'
                : 'Changes are automatically logged here.'
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent_audit.map((log) => (
              <li
                key={log.id}
                className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'bn' ? log.summary_bn : log.summary_en}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {log.actor_name} · {log.action}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {formatDateTime(log.created_at, lang, nf)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
