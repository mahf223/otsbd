import React, { useCallback, useEffect, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import { Download, Printer, RefreshCw, Search } from 'lucide-react';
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
import { formatDateTime, formatInteger, formatMoneyPaisa } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { formatMilliQty, inputQtyToMilli } from '../../lib/phase2-api';
import {
  ADJUSTMENT_TYPE_LABELS,
  movementLabel,
  phase4Api,
  STOCK_STATUS_LABELS,
} from '../../lib/phase4-api';
import type { Language, NumeralFormat } from '../../types/app';
import type {
  AdjustmentType,
  InventoryItem,
  InventorySummary,
  StockAdjustmentRow,
  StockMovementRow,
} from '../../types/phase4';

const parseQtyToMilli = (raw: string): number | null => {
  if (!raw.trim()) return null;
  const val = inputQtyToMilli(raw);
  return Number.isFinite(val) ? val : null;
};

type TabId = 'stock' | 'ledger' | 'adjust' | 'reorder' | 'valuation';

export function InventoryModule({
  lang,
  numeralFormat: nf,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [tab, setTab] = useState<TabId>('stock');
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [movements, setMovements] = useState<StockMovementRow[]>([]);
  const [adjustments, setAdjustments] = useState<StockAdjustmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Filters
  const [q, setQ] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL');
  const [ledgerType, setLedgerType] = useState('ALL');
  const [ledgerQuery, setLedgerQuery] = useState('');

  // Adjustment form state
  const [adjType, setAdjType] = useState<AdjustmentType>('PHYSICAL_COUNT');
  const [adjProductId, setAdjProductId] = useState<number>(0);
  const [adjVariantId, setAdjVariantId] = useState<number | null>(null);
  const [adjQtyInput, setAdjQtyInput] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjNotes, setAdjNotes] = useState('');
  const [confirmAdjOpen, setConfirmAdjOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Threshold inline edit
  const [editingThreshold, setEditingThreshold] = useState<{
    id: number;
    min: string;
    target: string;
    over: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [inv, mv, adjs] = await Promise.all([
        phase4Api.getInventory({ q, stock_filter: tab === 'reorder' ? 'REORDER' : stockFilter }),
        phase4Api.getStockMovements({ q: ledgerQuery, movement_type: ledgerType }),
        phase4Api.listAdjustments(),
      ]);
      setItems(inv.items);
      setSummary(inv.summary);
      setMovements(mv.items);
      setAdjustments(adjs);
      if (adjProductId === 0 && inv.items.length > 0) {
        setAdjProductId(inv.items[0].id);
      }
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'ইনভেন্টরি তথ্য লোড করা যায়নি।'
            : 'Failed to load inventory data.'
      );
    } finally {
      setLoading(false);
    }
  }, [q, stockFilter, tab, ledgerQuery, ledgerType, lang, adjProductId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedAdjProduct = items.find((i) => i.id === adjProductId) ?? null;
  const selectedAdjVariant =
    selectedAdjProduct && adjVariantId
      ? selectedAdjProduct.variants.find((v) => v.id === adjVariantId) ?? null
      : null;

  const currentSystemQtyMilli = selectedAdjVariant
    ? selectedAdjVariant.stock_qty_milli
    : selectedAdjProduct?.stock_qty_milli ?? 0;
  const parsedAdjQtyMilli = parseQtyToMilli(adjQtyInput);
  const previewDeltaMilli =
    parsedAdjQtyMilli === null
      ? null
      : adjType === 'PHYSICAL_COUNT'
        ? parsedAdjQtyMilli - currentSystemQtyMilli
        : adjType === 'MANUAL_IN'
          ? parsedAdjQtyMilli
          : -parsedAdjQtyMilli;
  const previewNewQtyMilli =
    previewDeltaMilli === null ? null : currentSystemQtyMilli + previewDeltaMilli;

  const handleConfirmAdjustment = async () => {
    if (!selectedAdjProduct || parsedAdjQtyMilli === null) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await phase4Api.createAdjustment({
        adjustment_type: adjType,
        reason: adjReason.trim(),
        notes: adjNotes.trim(),
        auto_confirm: true,
        items: [
          {
            product_id: selectedAdjProduct.id,
            variant_id: adjVariantId,
            quantity_milli: parsedAdjQtyMilli,
          },
        ],
      });
      setSuccess(
        lang === 'bn'
          ? 'স্টক সমন্বয় সফলভাবে সম্পন্ন হয়েছে এবং লেজারে সংরক্ষিত হয়েছে।'
          : 'Stock adjustment posted and recorded in the ledger.'
      );
      setAdjQtyInput('');
      setAdjReason('');
      setAdjNotes('');
      setConfirmAdjOpen(false);
      await loadAll();
      onDataChanged();
    } catch (err) {
      setConfirmAdjOpen(false);
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'স্টক সমন্বয় সংরক্ষণ করা যায়নি।'
            : 'Failed to save stock adjustment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveThreshold = async () => {
    if (!editingThreshold) return;
    const min = parseQtyToMilli(editingThreshold.min) ?? 0;
    const target = parseQtyToMilli(editingThreshold.target) ?? 0;
    const over = parseQtyToMilli(editingThreshold.over) ?? 0;
    try {
      await phase4Api.updateThresholds(editingThreshold.id, {
        low_stock_alert_milli: Math.max(0, min),
        target_stock_milli: Math.max(0, target),
        overstock_threshold_milli: Math.max(0, over),
      });
      setEditingThreshold(null);
      setSuccess(lang === 'bn' ? 'স্টক সীমা হালনাগাদ হয়েছে।' : 'Thresholds updated.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : 'Update failed.'
      );
    }
  };

  const tabs: Array<{ id: TabId; labelBn: string; labelEn: string }> = [
    { id: 'stock', labelBn: 'বর্তমান স্টক', labelEn: 'Current Stock' },
    { id: 'ledger', labelBn: 'স্টক লেজার', labelEn: 'Movement Ledger' },
    { id: 'adjust', labelBn: 'স্টক সমন্বয়', labelEn: 'Stock Adjustment' },
    { id: 'reorder', labelBn: 'লো-স্টক ও রিঅর্ডার', labelEn: 'Low Stock & Reorder' },
    { id: 'valuation', labelBn: 'স্টক মূল্যায়ন', labelEn: 'Valuation (WAC)' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'মোট স্টক মূল্য (ক্রয়মূল্য/WAC)' : 'Total Stock Value (WAC)'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatMoneyPaisa(summary.total_cost_value_paisa, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `সক্রিয় পণ্য: ${formatInteger(summary.active_products, nf)}`
                : `Active products: ${formatInteger(summary.active_products, nf)}`}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'সম্ভাব্য বিক্রয় মূল্য' : 'Potential Retail Value'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
              {formatMoneyPaisa(summary.total_retail_value_paisa, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `সম্ভাব্য গ্রস মার্জিন: ${formatMoneyPaisa(summary.potential_gross_margin_paisa, nf)}`
                : `Est. margin: ${formatMoneyPaisa(summary.potential_gross_margin_paisa, nf)}`}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'কম স্টক সতর্কতা' : 'Low Stock Products'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {formatInteger(summary.low_stock_count, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn' ? 'ন্যূনতম সীমার নিচে' : 'At or below minimum level'}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'স্টক শেষ পণ্য' : 'Out of Stock'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
              {formatInteger(summary.out_of_stock_count, nf)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {lang === 'bn'
                ? `অতিরিক্ত স্টক: ${formatInteger(summary.overstock_count, nf)}`
                : `Overstock: ${formatInteger(summary.overstock_count, nf)}`}
            </div>
          </div>
        </div>
      )}

      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#1FBBE8]/15 text-[#086580] dark:text-[#66d7f5]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {lang === 'bn' ? t.labelBn : t.labelEn}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const url = tab === 'ledger'
                ? '/api/stock-movements/export.csv'
                : `/api/inventory/export.csv?stock_filter=${tab === 'reorder' ? 'REORDER' : stockFilter}`;
              void downloadWithAuth(url, tab === 'ledger' ? 'ots_stock_movements.csv' : 'ots_inventory.csv');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <SecondaryButton type="button" onClick={() => window.print()} className="px-3 py-1.5 text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
          </SecondaryButton>
          <SecondaryButton type="button" onClick={loadAll} className="px-3 py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </SecondaryButton>
        </div>
      </div>

      {/* TAB: Current Stock & Valuation */}
      {(tab === 'stock' || tab === 'valuation' || tab === 'reorder') && (
        <SectionCard
          title={
            tab === 'stock'
              ? lang === 'bn'
                ? 'বর্তমান স্টক তালিকা'
                : 'Current Inventory'
              : tab === 'reorder'
                ? lang === 'bn'
                  ? 'লো-স্টক ও প্রস্তাবিত রিঅর্ডার তালিকা'
                  : 'Low Stock & Suggested Reorder'
                : lang === 'bn'
                  ? 'স্টক মূল্যায়ন (Weighted Average Cost)'
                  : 'Stock Valuation (Weighted Average Cost)'
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={lang === 'bn' ? 'পণ্য, SKU বা বারকোড...' : 'Search product, SKU...'}
                  className={`${inputBaseClass} w-52 pl-8 py-1.5 text-xs`}
                />
              </div>
              {tab !== 'reorder' && (
                <select
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                  className={`${inputBaseClass} w-auto py-1.5 text-xs`}
                >
                  <option value="ALL">{lang === 'bn' ? 'সকল অবস্থা' : 'All Status'}</option>
                  <option value="IN_STOCK">{lang === 'bn' ? 'পর্যাপ্ত স্টক' : 'In Stock'}</option>
                  <option value="LOW_STOCK">{lang === 'bn' ? 'স্টক কম' : 'Low Stock'}</option>
                  <option value="OUT_OF_STOCK">{lang === 'bn' ? 'স্টক শেষ' : 'Out of Stock'}</option>
                  <option value="OVERSTOCK">{lang === 'bn' ? 'অতিরিক্ত স্টক' : 'Overstock'}</option>
                  <option value="INACTIVE">{lang === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}</option>
                </select>
              )}
            </div>
          }
        >
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : items.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'কোনো পণ্য পাওয়া যায়নি' : 'No inventory records found'}
              description={
                lang === 'bn'
                  ? 'ফিল্টার পরিবর্তন করুন অথবা পণ্য ব্যবস্থাপনা থেকে পণ্য যোগ করুন।'
                  : 'Try changing the filter or add products.'
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'পণ্য ও SKU' : 'Product / SKU'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'বর্তমান স্টক' : 'Available'}</th>
                    {tab === 'reorder' ? (
                      <>
                        <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'ন্যূনতম' : 'Min'}</th>
                        <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'লক্ষ্যমাত্রা' : 'Target'}</th>
                        <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'রিঅর্ডার পরামর্শ' : 'Reorder Qty'}</th>
                        <th className="pb-2.5 text-right">{lang === 'bn' ? 'সীমা' : 'Edit'}</th>
                      </>
                    ) : (
                      <>
                        <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'গড় ক্রয়মূল্য (WAC)' : 'Avg Cost'}</th>
                        <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'স্টক মূল্য' : 'Stock Value'}</th>
                        {tab === 'valuation' && (
                          <>
                            <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'বিক্রয় মূল্য' : 'Retail Value'}</th>
                            <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'সম্ভাব্য লাভ' : 'Est. Profit'}</th>
                          </>
                        )}
                        <th className="pb-2.5 text-right">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {items.map((it) => {
                    const st = STOCK_STATUS_LABELS[it.stock_status];
                    const isEditing = editingThreshold?.id === it.id;
                    return (
                      <React.Fragment key={it.id}>
                        <tr className="h-12">
                          <td className="pr-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {lang === 'bn' ? it.name_bn : it.name_en || it.name_bn}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {it.sku}
                              {it.category_name_bn ? ` · ${it.category_name_bn}` : ''}
                            </div>
                          </td>
                          <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatMilliQty(it.stock_qty_milli, nf)}{' '}
                            {lang === 'bn' ? it.unit_symbol_bn : it.unit_symbol_en}
                          </td>
                          {tab === 'reorder' ? (
                            <>
                              <td className="pr-4 text-right font-mono text-xs tabular-nums">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editingThreshold.min}
                                    onChange={(e) => setEditingThreshold({ ...editingThreshold, min: e.target.value })}
                                    className={`${inputBaseClass} w-20 py-1 text-right text-xs`}
                                  />
                                ) : (
                                  formatMilliQty(it.low_stock_alert_milli, nf)
                                )}
                              </td>
                              <td className="pr-4 text-right font-mono text-xs tabular-nums">
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={editingThreshold.target}
                                    onChange={(e) => setEditingThreshold({ ...editingThreshold, target: e.target.value })}
                                    className={`${inputBaseClass} w-20 py-1 text-right text-xs`}
                                  />
                                ) : (
                                  formatMilliQty(it.target_stock_milli, nf)
                                )}
                              </td>
                              <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
                                {formatMilliQty(it.suggested_reorder_milli, nf)}
                              </td>
                              <td className="text-right">
                                {isEditing ? (
                                  <div className="inline-flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleSaveThreshold}
                                      className="text-xs font-semibold text-[#0A7B9C] hover:underline cursor-pointer"
                                    >
                                      {lang === 'bn' ? 'সংরক্ষণ' : 'Save'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingThreshold(null)}
                                      className="text-xs text-slate-500 hover:underline cursor-pointer"
                                    >
                                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingThreshold({
                                        id: it.id,
                                        min: String(it.low_stock_alert_milli / 1000),
                                        target: String(it.target_stock_milli / 1000),
                                        over: String(it.overstock_threshold_milli / 1000),
                                      })
                                    }
                                    className="text-xs font-medium text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'পরিবর্তন' : 'Edit'}
                                  </button>
                                )}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="pr-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                                {formatMoneyPaisa(it.effective_avg_cost_paisa, nf)}
                              </td>
                              <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {formatMoneyPaisa(it.stock_value_paisa, nf)}
                              </td>
                              {tab === 'valuation' && (
                                <>
                                  <td className="pr-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                                    {formatMoneyPaisa(it.retail_value_paisa, nf)}
                                  </td>
                                  <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                                    {formatMoneyPaisa(it.potential_profit_paisa, nf)}
                                  </td>
                                </>
                              )}
                              <td className={`text-right text-xs font-medium ${st.colorClass}`}>
                                {lang === 'bn' ? st.bn : st.en}
                              </td>
                            </>
                          )}
                        </tr>
                        {it.variants.length > 0 &&
                          it.variants.map((v) => (
                            <tr key={`v-${v.id}`} className="bg-slate-50/50 text-xs dark:bg-slate-950/40">
                              <td className="py-1.5 pl-6 pr-4 text-slate-600 dark:text-slate-400">
                                ↳ {v.variant_name} <span className="font-mono text-[10px]">({v.sku})</span>
                              </td>
                              <td className="py-1.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                {formatMilliQty(v.stock_qty_milli, nf)}
                              </td>
                              {tab === 'reorder' ? (
                                <td colSpan={4} />
                              ) : (
                                <>
                                  <td className="py-1.5 pr-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                    {formatMoneyPaisa(v.effective_cost_paisa, nf)}
                                  </td>
                                  <td className="py-1.5 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                    {formatMoneyPaisa(v.stock_value_paisa, nf)}
                                  </td>
                                  {tab === 'valuation' && (
                                    <>
                                      <td className="py-1.5 pr-4 text-right font-mono tabular-nums">
                                        {formatMoneyPaisa(v.retail_value_paisa, nf)}
                                      </td>
                                      <td className="py-1.5 pr-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                                        {formatMoneyPaisa(v.retail_value_paisa - v.stock_value_paisa, nf)}
                                      </td>
                                    </>
                                  )}
                                  <td className="py-1.5 text-right text-slate-400">—</td>
                                </>
                              )}
                            </tr>
                          ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* TAB: Stock Movement Ledger */}
      {tab === 'ledger' && (
        <SectionCard
          title={lang === 'bn' ? 'অপরিবর্তনীয় স্টক মুভমেন্ট লেজার' : 'Stock Movement Ledger'}
          subtitle={
            lang === 'bn'
              ? 'প্রতিটি ক্রয়, বিক্রয়, ফেরত, ক্ষতি ও সমন্বয় এখানে স্থায়ীভাবে সংরক্ষিত।'
              : 'Append-only audit trail of every stock change.'
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={ledgerQuery}
                onChange={(e) => setLedgerQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'রেফারেন্স, পণ্য বা কারণ...' : 'Search ref, product...'}
                className={`${inputBaseClass} w-48 py-1.5 text-xs`}
              />
              <select
                value={ledgerType}
                onChange={(e) => setLedgerType(e.target.value)}
                className={`${inputBaseClass} w-auto py-1.5 text-xs`}
              >
                <option value="ALL">{lang === 'bn' ? 'সকল ধরন' : 'All Types'}</option>
                {['OPENING', 'PURCHASE', 'SALE', 'SALE_CANCEL', 'SALE_RETURN', 'PURCHASE_RETURN', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE', 'LOSS', 'EXPIRED', 'PERSONAL_USE'].map((t) => (
                  <option key={t} value={t}>
                    {movementLabel(t, lang)}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : movements.length === 0 ? (
            <EmptyState
              title={lang === 'bn' ? 'কোনো স্টক মুভমেন্ট নেই' : 'No stock movements yet'}
              description={lang === 'bn' ? 'লেনদেন সম্পন্ন হলে এখানে রেকর্ড দেখা যাবে।' : 'Stock changes will appear here.'}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'পণ্য' : 'Product'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ধরন ও রেফারেন্স' : 'Type & Ref'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'পরিবর্তন' : 'Change'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'পরবর্তী স্টক' : 'Balance'}</th>
                    <th className="pb-2.5">{lang === 'bn' ? 'কারণ / নোট' : 'Reason / Note'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {movements.map((m) => (
                    <tr key={m.id} className="h-11">
                      <td className="pr-4 font-mono text-[11px] whitespace-nowrap text-slate-500">
                        {formatDateTime(m.movement_date, lang, nf)}
                      </td>
                      <td className="pr-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {lang === 'bn' ? m.product_name_bn : m.product_name_en || m.product_name_bn}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {m.product_sku}
                          {m.variant_name ? ` · ${m.variant_name}` : ''}
                        </div>
                      </td>
                      <td className="pr-4 text-xs">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {movementLabel(m.movement_type, lang)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-500">{m.reference_id}</div>
                      </td>
                      <td
                        className={`pr-4 text-right font-mono text-xs font-semibold tabular-nums ${
                          m.quantity_delta_milli > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {m.quantity_delta_milli > 0 ? '+' : ''}
                        {formatMilliQty(m.quantity_delta_milli, nf)}
                      </td>
                      <td className="pr-4 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMilliQty(m.balance_after_milli, nf)}{' '}
                        {lang === 'bn' ? m.unit_symbol_bn : m.unit_symbol_en}
                      </td>
                      <td className="text-xs text-slate-500 dark:text-slate-400">
                        {m.reason || m.note || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* TAB: Stock Adjustment */}
      {tab === 'adjust' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <SectionCard
            className="lg:col-span-5"
            title={lang === 'bn' ? 'নতুন স্টক সমন্বয়' : 'New Stock Adjustment'}
            subtitle={
              lang === 'bn'
                ? 'কারণ উল্লেখ করা বাধ্যতামূলক। নিশ্চিত করার আগে পার্থক্য যাচাই করুন।'
                : 'A reason is mandatory. Review difference before posting.'
            }
          >
            <div className="space-y-4">
              <FormField label={lang === 'bn' ? 'সমন্বয়ের ধরন' : 'Adjustment Type'} required>
                <select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as AdjustmentType)}
                  className={inputBaseClass}
                >
                  {(Object.keys(ADJUSTMENT_TYPE_LABELS) as AdjustmentType[]).map((k) => (
                    <option key={k} value={k}>
                      {lang === 'bn' ? ADJUSTMENT_TYPE_LABELS[k].bn : ADJUSTMENT_TYPE_LABELS[k].en}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label={lang === 'bn' ? 'পণ্য নির্বাচন' : 'Product'} required>
                <select
                  value={adjProductId}
                  onChange={(e) => {
                    setAdjProductId(Number(e.target.value));
                    setAdjVariantId(null);
                  }}
                  className={inputBaseClass}
                >
                  {items.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.name_bn} ({it.sku})
                    </option>
                  ))}
                </select>
              </FormField>

              {selectedAdjProduct && selectedAdjProduct.variants.length > 0 && (
                <FormField label={lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Variant'} required>
                  <select
                    value={adjVariantId ?? ''}
                    onChange={(e) => setAdjVariantId(e.target.value ? Number(e.target.value) : null)}
                    className={inputBaseClass}
                  >
                    <option value="">{lang === 'bn' ? 'ভ্যারিয়েন্ট নির্বাচন করুন' : 'Select variant'}</option>
                    {selectedAdjProduct.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.variant_name} ({formatMilliQty(v.stock_qty_milli, nf)})
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              <FormField
                label={
                  adjType === 'PHYSICAL_COUNT'
                    ? lang === 'bn'
                      ? 'গণনাকৃত প্রকৃত স্টক'
                      : 'Actual Counted Quantity'
                    : lang === 'bn'
                      ? 'সমন্বয়ের পরিমাণ'
                      : 'Adjustment Quantity'
                }
                required
              >
                <input
                  type="text"
                  value={adjQtyInput}
                  onChange={(e) => setAdjQtyInput(e.target.value)}
                  placeholder="0"
                  className={`${inputBaseClass} font-mono`}
                />
              </FormField>

              {/* Live difference preview */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex justify-between">
                  <span className="text-slate-500">{lang === 'bn' ? 'বর্তমান সিস্টেম স্টক:' : 'Current System:'}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatMilliQty(currentSystemQtyMilli, nf)}
                  </span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-slate-500">{lang === 'bn' ? 'পার্থক্য:' : 'Difference:'}</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      previewDeltaMilli && previewDeltaMilli > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : previewDeltaMilli && previewDeltaMilli < 0
                          ? 'text-red-600 dark:text-red-400'
                          : ''
                    }`}
                  >
                    {previewDeltaMilli === null
                      ? '—'
                      : `${previewDeltaMilli > 0 ? '+' : ''}${formatMilliQty(previewDeltaMilli, nf)}`}
                  </span>
                </div>
                <div className="mt-1 flex justify-between border-t border-slate-200 pt-1 dark:border-slate-800">
                  <span className="text-slate-500">{lang === 'bn' ? 'নতুন স্টক হবে:' : 'New Stock:'}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {previewNewQtyMilli === null ? '—' : formatMilliQty(previewNewQtyMilli, nf)}
                  </span>
                </div>
              </div>

              <FormField label={lang === 'bn' ? 'কারণ (বাধ্যতামূলক)' : 'Reason (Required)'} required>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: মেয়াদ শেষ / মাসিক গণনা' : 'e.g., Damaged in store / Monthly count'}
                  className={inputBaseClass}
                />
              </FormField>

              <FormField label={lang === 'bn' ? 'অতিরিক্ত নোট' : 'Notes'}>
                <input
                  type="text"
                  value={adjNotes}
                  onChange={(e) => setAdjNotes(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>

              <PrimaryButton
                type="button"
                disabled={
                  !selectedAdjProduct ||
                  parsedAdjQtyMilli === null ||
                  previewDeltaMilli === 0 ||
                  adjReason.trim().length < 2 ||
                  (selectedAdjProduct.variants.length > 0 && adjVariantId === null)
                }
                onClick={() => setConfirmAdjOpen(true)}
                className="w-full"
              >
                {lang === 'bn' ? 'সমন্বয় নিশ্চিত করুন' : 'Post Stock Adjustment'}
              </PrimaryButton>
            </div>
          </SectionCard>

          <SectionCard
            className="lg:col-span-7"
            title={lang === 'bn' ? 'সমন্বয়ের ইতিহাস' : 'Adjustment History'}
          >
            {adjustments.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'এখনও কোনো স্টক সমন্বয় হয়নি' : 'No adjustments yet'}
                description={lang === 'bn' ? 'বাম পাশের ফর্ম থেকে নতুন সমন্বয় যোগ করুন।' : 'Post an adjustment from the form.'}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="pb-2.5 pr-4">{lang === 'bn' ? 'নম্বর ও তারিখ' : 'No / Date'}</th>
                      <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                      <th className="pb-2.5">{lang === 'bn' ? 'কারণ' : 'Reason'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {adjustments.map((a) => (
                      <tr key={a.id} className="h-11">
                        <td className="pr-4">
                          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {a.adjustment_no}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatDateTime(a.adjusted_at, lang, nf)}
                          </div>
                        </td>
                        <td className="pr-4 text-xs text-slate-700 dark:text-slate-300">
                          {lang === 'bn'
                            ? ADJUSTMENT_TYPE_LABELS[a.adjustment_type]?.bn
                            : ADJUSTMENT_TYPE_LABELS[a.adjustment_type]?.en}
                        </td>
                        <td className="text-xs text-slate-600 dark:text-slate-400">{a.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      <ConfirmDialog
        open={confirmAdjOpen}
        title={lang === 'bn' ? 'স্টক সমন্বয় নিশ্চিত করবেন?' : 'Confirm Stock Adjustment?'}
        description={
          lang === 'bn'
            ? `${selectedAdjProduct?.name_bn ?? ''} — পরিবর্তন: ${previewDeltaMilli !== null ? formatMilliQty(previewDeltaMilli, nf) : ''}। এটি স্টক লেজারে স্থায়ীভাবে রেকর্ড হবে।`
            : `Adjust ${selectedAdjProduct?.name_en || selectedAdjProduct?.name_bn || ''} by ${previewDeltaMilli !== null ? formatMilliQty(previewDeltaMilli, nf) : ''}. This posts an immutable ledger entry.`
        }
        confirmLabel={lang === 'bn' ? 'হ্যাঁ, পোস্ট করুন' : 'Yes, Post'}
        cancelLabel={lang === 'bn' ? 'বাতিল' : 'Cancel'}
        busy={submitting}
        onConfirm={handleConfirmAdjustment}
        onCancel={() => setConfirmAdjOpen(false)}
      />
    </div>
  );
}
