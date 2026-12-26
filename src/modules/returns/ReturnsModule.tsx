import React, { useCallback, useEffect, useState } from 'react';
import { Printer, RefreshCw } from 'lucide-react';
import {
  AlertBanner,
  EmptyState,
  FormField,
  inputBaseClass,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
} from '../../components/ui/Primitives';
import { formatDateTime, formatMoneyPaisa } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { formatMilliQty, inputQtyToMilli, inputTakaToPaisa } from '../../lib/phase2-api';
import { PAYMENT_METHOD_LABELS, phase3Api, labelOf } from '../../lib/phase3-api';
import { CONDITION_LABELS, phase4Api } from '../../lib/phase4-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { PaymentMethod, SaleRow } from '../../types/phase3';
import type {
  ExchangeRow,
  InventoryItem,
  PurchaseRow,
  ReturnCondition,
  ReturnRow,
} from '../../types/phase4';

const parseMoneyToPaisa = (raw: string): number | null => {
  if (!raw.trim()) return null;
  const val = inputTakaToPaisa(raw);
  return Number.isFinite(val) ? val : null;
};
const parseQtyToMilli = (raw: string): number | null => {
  if (!raw.trim()) return null;
  const val = inputQtyToMilli(raw);
  return Number.isFinite(val) ? val : null;
};

type TabId = 'sale_return' | 'purchase_return' | 'exchange' | 'history';

export function ReturnsModule({
  lang,
  numeralFormat: nf,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [tab, setTab] = useState<TabId>('sale_return');
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [exchanges, setExchanges] = useState<ExchangeRow[]>([]);
  const [salesList, setSalesList] = useState<SaleRow[]>([]);
  const [purchasesList, setPurchasesList] = useState<PurchaseRow[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sales Return state
  const [selectedSaleId, setSelectedSaleId] = useState<number>(0);
  const [saleReturnItems, setSaleReturnItems] = useState<
    Array<{
      sale_item_id: number;
      product_id: number;
      variant_id: number | null;
      name: string;
      returnable_milli: number;
      unit_price_paisa: number;
      qty: string;
      condition: ReturnCondition;
    }>
  >([]);
  const [srReason, setSrReason] = useState('');
  const [srRefundInput, setSrRefundInput] = useState('0');
  const [srDueAdjInput, setSrDueAdjInput] = useState('0');
  const [srMethod, setSrMethod] = useState<PaymentMethod>('CASH');

  // Purchase Return state
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<number>(0);
  const [purReturnItems, setPurReturnItems] = useState<
    Array<{
      purchase_item_id: number;
      product_id: number;
      variant_id: number | null;
      name: string;
      returnable_milli: number;
      unit_cost_paisa: number;
      qty: string;
      condition: ReturnCondition;
    }>
  >([]);
  const [prReason, setPrReason] = useState('');
  const [prRefundInput, setPrRefundInput] = useState('0');
  const [prDueAdjInput, setPrDueAdjInput] = useState('0');
  const [prMethod, setPrMethod] = useState<PaymentMethod>('CASH');

  // Exchange state
  const [exSaleId, setExSaleId] = useState<number>(0);
  const [exReturnItems, setExReturnItems] = useState<typeof saleReturnItems>([]);
  const [exRepProductId, setExRepProductId] = useState<number>(0);
  const [exRepQty, setExRepQty] = useState('1');
  const [exReason, setExReason] = useState('');
  const [exSettlementInput, setExSettlementInput] = useState('0');
  const [exMethod, setExMethod] = useState<PaymentMethod>('CASH');

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [retRows, excRows, sRes, pList, inv] = await Promise.all([
        phase4Api.listReturns(),
        phase4Api.listExchanges(),
        phase3Api.listSales({ status: 'CONFIRMED', limit: 100 }),
        phase4Api.listPurchases({ status: 'CONFIRMED' }),
        phase4Api.getInventory(),
      ]);
      setReturns(retRows);
      setExchanges(excRows);
      setSalesList(sRes.items);
      setPurchasesList(pList);
      setInventory(inv.items);
      if (exRepProductId === 0 && inv.items.length > 0) setExRepProductId(inv.items[0].id);
    } catch (err) {
      setError(err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Load failed.');
    } finally {
      setLoading(false);
    }
  }, [lang, exRepProductId]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadSaleElig = async (saleId: number, forExchange = false) => {
    if (!saleId) return;
    try {
      const elig = await phase4Api.getSaleReturnEligibility(saleId);
      const mapped = elig.items.map((it) => ({
        sale_item_id: it.sale_item_id,
        product_id: it.product_id,
        variant_id: it.variant_id,
        name: `${it.product_name_snapshot}${it.variant_name_snapshot ? ` (${it.variant_name_snapshot})` : ''}`,
        returnable_milli: it.returnable_qty_milli,
        unit_price_paisa: it.unit_price_paisa,
        qty: '0',
        condition: 'RESELLABLE' as ReturnCondition,
      }));
      if (forExchange) {
        setExSaleId(saleId);
        setExReturnItems(mapped);
      } else {
        setSelectedSaleId(saleId);
        setSaleReturnItems(mapped);
      }
    } catch (err) {
      setError(err instanceof ClientApiError ? err.payload.message_bn : 'Eligibility load failed.');
    }
  };

  const loadPurchaseElig = async (purchaseId: number) => {
    if (!purchaseId) return;
    try {
      const elig = await phase4Api.getPurchaseReturnEligibility(purchaseId);
      setSelectedPurchaseId(purchaseId);
      setPurReturnItems(
        elig.items.map((it) => ({
          purchase_item_id: it.purchase_item_id,
          product_id: it.product_id,
          variant_id: it.variant_id,
          name: `${it.product_name_snapshot}${it.variant_name_snapshot ? ` (${it.variant_name_snapshot})` : ''}`,
          returnable_milli: it.returnable_qty_milli,
          unit_cost_paisa: it.unit_cost_paisa,
          qty: '0',
          condition: 'RESELLABLE',
        }))
      );
    } catch (err) {
      setError(err instanceof ClientApiError ? err.payload.message_bn : 'Eligibility load failed.');
    }
  };

  const srTotalPaisa = saleReturnItems.reduce((sum, it) => {
    const qm = parseQtyToMilli(it.qty) ?? 0;
    return sum + Number((BigInt(qm) * BigInt(it.unit_price_paisa) + 500n) / 1000n);
  }, 0);

  const prTotalPaisa = purReturnItems.reduce((sum, it) => {
    const qm = parseQtyToMilli(it.qty) ?? 0;
    return sum + Number((BigInt(qm) * BigInt(it.unit_cost_paisa) + 500n) / 1000n);
  }, 0);

  const handleSubmitSalesReturn = async () => {
    const items = saleReturnItems
      .map((it) => ({ ...it, qm: parseQtyToMilli(it.qty) ?? 0 }))
      .filter((it) => it.qm > 0)
      .map((it) => ({
        sale_item_id: it.sale_item_id,
        product_id: it.product_id,
        variant_id: it.variant_id,
        quantity_milli: it.qm,
        condition: it.condition,
      }));
    if (items.length === 0 || !srReason.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await phase4Api.createSalesReturn({
        original_sale_id: selectedSaleId,
        reason: srReason.trim(),
        refund_paisa: parseMoneyToPaisa(srRefundInput) ?? 0,
        due_adjustment_paisa: parseMoneyToPaisa(srDueAdjInput) ?? 0,
        refund_method: srMethod,
        items,
      });
      setSuccess(
        lang === 'bn'
          ? `বিক্রয় ফেরত ${res.return_record.return_no} সম্পন্ন হয়েছে।`
          : `Sales return ${res.return_record.return_no} posted.`
      );
      setSrReason('');
      setSrRefundInput('0');
      setSrDueAdjInput('0');
      setSaleReturnItems([]);
      setSelectedSaleId(0);
      await loadBase();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Return failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPurchaseReturn = async () => {
    const items = purReturnItems
      .map((it) => ({ ...it, qm: parseQtyToMilli(it.qty) ?? 0 }))
      .filter((it) => it.qm > 0)
      .map((it) => ({
        purchase_item_id: it.purchase_item_id,
        product_id: it.product_id,
        variant_id: it.variant_id,
        quantity_milli: it.qm,
        condition: it.condition,
      }));
    if (items.length === 0 || !prReason.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await phase4Api.createPurchaseReturn({
        original_purchase_id: selectedPurchaseId,
        reason: prReason.trim(),
        refund_paisa: parseMoneyToPaisa(prRefundInput) ?? 0,
        due_adjustment_paisa: parseMoneyToPaisa(prDueAdjInput) ?? 0,
        refund_method: prMethod,
        items,
      });
      setSuccess(
        lang === 'bn'
          ? `ক্রয় ফেরত ${res.return_record.return_no} সম্পন্ন হয়েছে।`
          : `Purchase return ${res.return_record.return_no} posted.`
      );
      setPrReason('');
      setPrRefundInput('0');
      setPrDueAdjInput('0');
      setPurReturnItems([]);
      setSelectedPurchaseId(0);
      await loadBase();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Return failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitExchange = async () => {
    const retItems = exReturnItems
      .map((it) => ({ ...it, qm: parseQtyToMilli(it.qty) ?? 0 }))
      .filter((it) => it.qm > 0)
      .map((it) => ({
        sale_item_id: it.sale_item_id,
        product_id: it.product_id,
        variant_id: it.variant_id,
        quantity_milli: it.qm,
        condition: it.condition,
      }));
    const repQtyMilli = parseQtyToMilli(exRepQty) ?? 0;
    if (retItems.length === 0 || repQtyMilli <= 0 || !exRepProductId || !exReason.trim()) return;

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await phase4Api.createExchange({
        original_sale_id: exSaleId,
        reason: exReason.trim(),
        return_items: retItems,
        replacement_items: [{ product_id: exRepProductId, quantity_milli: repQtyMilli }],
        settlement_amount_paisa: parseMoneyToPaisa(exSettlementInput) ?? 0,
        settlement_method: exMethod,
      });
      setSuccess(lang === 'bn' ? 'পণ্য বিনিময় সফলভাবে সম্পন্ন হয়েছে।' : 'Product exchange completed atomically.');
      setExReason('');
      setExReturnItems([]);
      setExSaleId(0);
      setExSettlementInput('0');
      await loadBase();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Exchange failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const exRetValue = exReturnItems.reduce((sum, it) => {
    const qm = parseQtyToMilli(it.qty) ?? 0;
    return sum + Number((BigInt(qm) * BigInt(it.unit_price_paisa) + 500n) / 1000n);
  }, 0);
  const exRepProd = inventory.find((p) => p.id === exRepProductId);
  const exRepValue = exRepProd
    ? Number((BigInt(parseQtyToMilli(exRepQty) ?? 0) * BigInt(exRepProd.sale_price_paisa) + 500n) / 1000n)
    : 0;
  const exDiff = exRepValue - exRetValue;

  const tabs: Array<{ id: TabId; bn: string; en: string }> = [
    { id: 'sale_return', bn: 'বিক্রয় ফেরত', en: 'Sales Return' },
    { id: 'purchase_return', bn: 'ক্রয় ফেরত', en: 'Purchase Return' },
    { id: 'exchange', bn: 'পণ্য বিনিময়', en: 'Product Exchange' },
    { id: 'history', bn: 'ফেরত ও বিনিময় ইতিহাস', en: 'History' },
  ];

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />}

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
              {lang === 'bn' ? t.bn : t.en}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <SecondaryButton type="button" onClick={() => window.print()} className="px-3 py-1.5 text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
          </SecondaryButton>
          <SecondaryButton type="button" onClick={loadBase} className="px-3 py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </SecondaryButton>
        </div>
      </div>

      {/* SALES RETURN */}
      {tab === 'sale_return' && (
        <SectionCard
          title={lang === 'bn' ? 'বিক্রয় ফেরত (মূল চালানের বিপরীতে)' : 'Sales Return (Linked to Invoice)'}
          subtitle={
            lang === 'bn'
              ? 'শুধুমাত্র পুনঃবিক্রয়যোগ্য পণ্য স্টকে যোগ হবে; ক্ষতিগ্রস্ত/মেয়াদোত্তীর্ণ পণ্য স্টকে যোগ হবে না।'
              : 'Only resellable items restore available stock. Damaged/expired items do not inflate stock.'
          }
        >
          <div className="space-y-4">
            <FormField label={lang === 'bn' ? 'মূল বিক্রয় চালান নির্বাচন করুন' : 'Select Original Sale Invoice'} required>
              <select
                value={selectedSaleId}
                onChange={(e) => loadSaleElig(Number(e.target.value), false)}
                className={inputBaseClass}
              >
                <option value={0}>{lang === 'bn' ? 'চালান নির্বাচন করুন...' : 'Choose invoice...'}</option>
                {salesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.invoice_no} — {s.customer_name_snapshot} ({formatMoneyPaisa(s.total_paisa, nf)} · বাকি: {formatMoneyPaisa(s.due_paisa, nf)})
                  </option>
                ))}
              </select>
            </FormField>

            {saleReturnItems.length > 0 && (
              <>
                <div className="space-y-2">
                  {saleReturnItems.map((it, idx) => (
                    <div key={it.sale_item_id} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-12 dark:border-slate-800">
                      <div className="sm:col-span-4">
                        <div className="text-sm font-medium">{it.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {lang === 'bn' ? 'ফেরতযোগ্য' : 'Returnable'}: {formatMilliQty(it.returnable_milli, nf)} · {formatMoneyPaisa(it.unit_price_paisa, nf)}
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={it.qty}
                          onChange={(e) =>
                            setSaleReturnItems((prev) => prev.map((row, i) => (i === idx ? { ...row, qty: e.target.value } : row)))
                          }
                          placeholder="Qty"
                          className={`${inputBaseClass} font-mono text-xs`}
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <select
                          value={it.condition}
                          onChange={(e) =>
                            setSaleReturnItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, condition: e.target.value as ReturnCondition } : row))
                            )
                          }
                          className={`${inputBaseClass} text-xs`}
                        >
                          {(Object.keys(CONDITION_LABELS) as ReturnCondition[]).map((c) => (
                            <option key={c} value={c}>
                              {lang === 'bn' ? CONDITION_LABELS[c].bn : CONDITION_LABELS[c].en}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-4">
                  <FormField label={lang === 'bn' ? 'নগদ রিফান্ড (৳)' : 'Cash Refund (BDT)'}>
                    <input type="text" value={srRefundInput} onChange={(e) => setSrRefundInput(e.target.value)} className={`${inputBaseClass} font-mono`} />
                  </FormField>
                  <FormField label={lang === 'bn' ? 'বাকি সমন্বয় (৳)' : 'Due Adjustment (BDT)'}>
                    <input type="text" value={srDueAdjInput} onChange={(e) => setSrDueAdjInput(e.target.value)} className={`${inputBaseClass} font-mono`} />
                  </FormField>
                  <FormField label={lang === 'bn' ? 'রিফান্ড মাধ্যম' : 'Method'}>
                    <select value={srMethod} onChange={(e) => setSrMethod(e.target.value as PaymentMethod)} className={inputBaseClass}>
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                        <option key={m} value={m}>{labelOf(PAYMENT_METHOD_LABELS, m, lang)}</option>
                      ))}
                    </select>
                  </FormField>
                  <div className="flex flex-col items-end justify-end">
                    <span className="text-xs text-slate-500">{lang === 'bn' ? 'মোট ফেরত মূল্য' : 'Return Total'}</span>
                    <span className="font-mono text-xl font-bold tabular-nums">{formatMoneyPaisa(srTotalPaisa, nf)}</span>
                  </div>
                </div>

                <FormField label={lang === 'bn' ? 'ফেরতের কারণ' : 'Return Reason'} required>
                  <input type="text" value={srReason} onChange={(e) => setSrReason(e.target.value)} className={inputBaseClass} placeholder={lang === 'bn' ? 'যেমন: ত্রুটিপূর্ণ / গ্রাহকের চাহিদা পরিবর্তন' : 'Reason for return'} />
                </FormField>

                <div className="flex justify-end">
                  <PrimaryButton type="button" disabled={submitting || srTotalPaisa <= 0 || srReason.trim().length < 2} onClick={handleSubmitSalesReturn}>
                    {lang === 'bn' ? 'বিক্রয় ফেরত সম্পন্ন করুন' : 'Post Sales Return'}
                  </PrimaryButton>
                </div>
              </>
            )}
          </div>
        </SectionCard>
      )}

      {/* PURCHASE RETURN */}
      {tab === 'purchase_return' && (
        <SectionCard title={lang === 'bn' ? 'ক্রয় ফেরত (সরবরাহকারী)' : 'Purchase Return (To Supplier)'}>
          <div className="space-y-4">
            <FormField label={lang === 'bn' ? 'মূল ক্রয় চালান নির্বাচন' : 'Select Original Purchase'} required>
              <select
                value={selectedPurchaseId}
                onChange={(e) => loadPurchaseElig(Number(e.target.value))}
                className={inputBaseClass}
              >
                <option value={0}>{lang === 'bn' ? 'ক্রয় চালান নির্বাচন করুন...' : 'Choose purchase...'}</option>
                {purchasesList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.purchase_no} — {p.supplier_name_snapshot} ({formatMoneyPaisa(p.total_paisa, nf)} · বাকি: {formatMoneyPaisa(p.due_paisa, nf)})
                  </option>
                ))}
              </select>
            </FormField>

            {purReturnItems.length > 0 && (
              <>
                <div className="space-y-2">
                  {purReturnItems.map((it, idx) => (
                    <div key={it.purchase_item_id} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-12 dark:border-slate-800">
                      <div className="sm:col-span-5">
                        <div className="text-sm font-medium">{it.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {lang === 'bn' ? 'ফেরতযোগ্য' : 'Returnable'}: {formatMilliQty(it.returnable_milli, nf)} · {formatMoneyPaisa(it.unit_cost_paisa, nf)}
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={it.qty}
                          onChange={(e) =>
                            setPurReturnItems((prev) => prev.map((row, i) => (i === idx ? { ...row, qty: e.target.value } : row)))
                          }
                          className={`${inputBaseClass} font-mono text-xs`}
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          value={it.condition}
                          onChange={(e) =>
                            setPurReturnItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, condition: e.target.value as ReturnCondition } : row))
                            )
                          }
                          className={`${inputBaseClass} text-xs`}
                        >
                          <option value="RESELLABLE">{lang === 'bn' ? 'ভালো / স্টক থেকে ফেরত' : 'Standard Return'}</option>
                          <option value="DAMAGED">{lang === 'bn' ? 'ক্ষতিগ্রস্ত' : 'Damaged'}</option>
                          <option value="EXPIRED">{lang === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Expired'}</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid gap-4 sm:grid-cols-4">
                  <FormField label={lang === 'bn' ? 'সরবরাহকারী রিফান্ড (৳)' : 'Supplier Refund (BDT)'}>
                    <input type="text" value={prRefundInput} onChange={(e) => setPrRefundInput(e.target.value)} className={`${inputBaseClass} font-mono`} />
                  </FormField>
                  <FormField label={lang === 'bn' ? 'দেনা সমন্বয় (৳)' : 'Due Adjustment (BDT)'}>
                    <input type="text" value={prDueAdjInput} onChange={(e) => setPrDueAdjInput(e.target.value)} className={`${inputBaseClass} font-mono`} />
                  </FormField>
                  <FormField label={lang === 'bn' ? 'মাধ্যম' : 'Method'}>
                    <select value={prMethod} onChange={(e) => setPrMethod(e.target.value as PaymentMethod)} className={inputBaseClass}>
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                        <option key={m} value={m}>{labelOf(PAYMENT_METHOD_LABELS, m, lang)}</option>
                      ))}
                    </select>
                  </FormField>
                  <div className="flex flex-col items-end justify-end">
                    <span className="text-xs text-slate-500">{lang === 'bn' ? 'মোট ফেরত মূল্য' : 'Total'}</span>
                    <span className="font-mono text-xl font-bold tabular-nums">{formatMoneyPaisa(prTotalPaisa, nf)}</span>
                  </div>
                </div>
                <FormField label={lang === 'bn' ? 'কারণ' : 'Reason'} required>
                  <input type="text" value={prReason} onChange={(e) => setPrReason(e.target.value)} className={inputBaseClass} />
                </FormField>
                <div className="flex justify-end">
                  <PrimaryButton type="button" disabled={submitting || prTotalPaisa <= 0 || prReason.trim().length < 2} onClick={handleSubmitPurchaseReturn}>
                    {lang === 'bn' ? 'ক্রয় ফেরত সম্পন্ন করুন' : 'Post Purchase Return'}
                  </PrimaryButton>
                </div>
              </>
            )}
          </div>
        </SectionCard>
      )}

      {/* PRODUCT EXCHANGE */}
      {tab === 'exchange' && (
        <SectionCard
          title={lang === 'bn' ? 'পণ্য বিনিময় (একই ট্রানজ্যাকশনে ফেরত + নতুন বিক্রয়)' : 'Product Exchange (Atomic Return + Replacement Sale)'}
        >
          <div className="space-y-4">
            <FormField label={lang === 'bn' ? 'মূল বিক্রয় চালান' : 'Original Sale Invoice'} required>
              <select value={exSaleId} onChange={(e) => loadSaleElig(Number(e.target.value), true)} className={inputBaseClass}>
                <option value={0}>{lang === 'bn' ? 'চালান নির্বাচন করুন...' : 'Choose invoice...'}</option>
                {salesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.invoice_no} — {s.customer_name_snapshot} ({formatMoneyPaisa(s.total_paisa, nf)})
                  </option>
                ))}
              </select>
            </FormField>

            {exReturnItems.length > 0 && (
              <>
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500">{lang === 'bn' ? 'ফেরত নেওয়া পণ্য:' : 'Returned Items:'}</div>
                  {exReturnItems.map((it, idx) => (
                    <div key={it.sale_item_id} className="grid gap-2 rounded-lg border border-slate-200 p-2.5 sm:grid-cols-12 dark:border-slate-800">
                      <div className="sm:col-span-5 text-sm">{it.name}</div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={it.qty}
                          onChange={(e) => setExReturnItems((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)))}
                          className={`${inputBaseClass} font-mono text-xs`}
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          value={it.condition}
                          onChange={(e) => setExReturnItems((prev) => prev.map((r, i) => (i === idx ? { ...r, condition: e.target.value as ReturnCondition } : r)))}
                          className={`${inputBaseClass} text-xs`}
                        >
                          {(Object.keys(CONDITION_LABELS) as ReturnCondition[]).map((c) => (
                            <option key={c} value={c}>{lang === 'bn' ? CONDITION_LABELS[c].bn : CONDITION_LABELS[c].en}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <FormField label={lang === 'bn' ? 'বদলে দেওয়া নতুন পণ্য' : 'Replacement Product'} required>
                    <select value={exRepProductId} onChange={(e) => setExRepProductId(Number(e.target.value))} className={inputBaseClass}>
                      {inventory.filter((p) => p.is_active === 1).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name_bn} ({formatMoneyPaisa(p.sale_price_paisa, nf)})
                        </option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label={lang === 'bn' ? 'পরিমাণ' : 'Qty'} required>
                    <input type="text" value={exRepQty} onChange={(e) => setExRepQty(e.target.value)} className={`${inputBaseClass} font-mono`} />
                  </FormField>
                  <FormField label={lang === 'bn' ? 'অতিরিক্ত গ্রহণ (৳)' : 'Customer Pays Now (BDT)'}>
                    <input type="text" value={exSettlementInput} onChange={(e) => setExSettlementInput(e.target.value)} className={`${inputBaseClass} font-mono`} />
                  </FormField>
                </div>

                <div className="grid gap-4 rounded-lg border border-slate-200 p-4 text-sm sm:grid-cols-3 dark:border-slate-800">
                  <div>
                    <div className="text-xs text-slate-500">{lang === 'bn' ? 'ফেরত মূল্য' : 'Returned Value'}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums">{formatMoneyPaisa(exRetValue, nf)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">{lang === 'bn' ? 'নতুন পণ্যের মূল্য' : 'Replacement Value'}</div>
                    <div className="font-mono text-lg font-semibold tabular-nums">{formatMoneyPaisa(exRepValue, nf)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">
                      {exDiff > 0 ? (lang === 'bn' ? 'ক্রেতা অতিরিক্ত দেবেন' : 'Customer Pays') : exDiff < 0 ? (lang === 'bn' ? 'ক্রেতাকে ফেরত' : 'Refund to Customer') : (lang === 'bn' ? 'সমান বিনিময়' : 'Even')}
                    </div>
                    <div className="font-mono text-lg font-bold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
                      {formatMoneyPaisa(Math.abs(exDiff), nf)}
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label={lang === 'bn' ? 'বিনিময়ের কারণ' : 'Exchange Reason'} required>
                    <input type="text" value={exReason} onChange={(e) => setExReason(e.target.value)} className={inputBaseClass} />
                  </FormField>
                  <FormField label={lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Method'}>
                    <select value={exMethod} onChange={(e) => setExMethod(e.target.value as PaymentMethod)} className={inputBaseClass}>
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                        <option key={m} value={m}>{labelOf(PAYMENT_METHOD_LABELS, m, lang)}</option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <div className="flex justify-end">
                  <PrimaryButton type="button" disabled={submitting || exRetValue <= 0 || exRepValue <= 0 || exReason.trim().length < 2} onClick={handleSubmitExchange}>
                    {lang === 'bn' ? 'পণ্য বিনিময় সম্পন্ন করুন' : 'Complete Exchange'}
                  </PrimaryButton>
                </div>
              </>
            )}
          </div>
        </SectionCard>
      )}

      {/* HISTORY */}
      {tab === 'history' && (
        <div className="space-y-6">
          <SectionCard title={lang === 'bn' ? 'সকল ফেরত তালিকা' : 'All Returns'}>
            {loading ? (
              <LoadingSkeleton rows={3} />
            ) : returns.length === 0 ? (
              <EmptyState title={lang === 'bn' ? 'কোনো ফেরত রেকর্ড নেই' : 'No returns yet'} description="" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'নম্বর ও তারিখ' : 'No / Date'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'ধরন ও মূল চালান' : 'Type / Ref'}</th>
                      <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'মোট মূল্য' : 'Value'}</th>
                      <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'রিফান্ড' : 'Refund'}</th>
                      <th className="pb-2">{lang === 'bn' ? 'কারণ' : 'Reason'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {returns.map((r) => (
                      <tr key={r.id} className="h-11">
                        <td className="pr-4">
                          <div className="font-mono text-xs font-semibold">{r.return_no}</div>
                          <div className="text-[11px] text-slate-500">{formatDateTime(r.returned_at, lang, nf)}</div>
                        </td>
                        <td className="pr-4 text-xs">
                          {r.return_type === 'SALE_RETURN' ? (lang === 'bn' ? 'বিক্রয় ফেরত' : 'Sales Return') : (lang === 'bn' ? 'ক্রয় ফেরত' : 'Purchase Return')} ·{' '}
                          <span className="font-mono">{r.original_invoice_no || r.original_purchase_no || '—'}</span>
                        </td>
                        <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums">{formatMoneyPaisa(r.total_paisa, nf)}</td>
                        <td className="pr-4 text-right font-mono text-xs tabular-nums">{formatMoneyPaisa(r.refund_paisa, nf)}</td>
                        <td className="text-xs text-slate-500">{r.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>

          <SectionCard title={lang === 'bn' ? 'পণ্য বিনিময় তালিকা' : 'Product Exchanges'}>
            {exchanges.length === 0 ? (
              <EmptyState title={lang === 'bn' ? 'কোনো বিনিময় রেকর্ড নেই' : 'No exchanges yet'} description="" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'বিনিময় নং' : 'Exchange No'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'মূল ↔ নতুন' : 'Orig ↔ New'}</th>
                      <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'ফেরত' : 'Returned'}</th>
                      <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'নতুন' : 'Replacement'}</th>
                      <th className="pb-2 text-right">{lang === 'bn' ? 'পার্থক্য' : 'Diff'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {exchanges.map((ex) => (
                      <tr key={ex.id} className="h-11">
                        <td className="pr-4 font-mono text-xs font-semibold">{ex.exchange_no}</td>
                        <td className="pr-4 font-mono text-xs">
                          {ex.original_invoice_no} ↔ {ex.replacement_invoice_no}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs tabular-nums">{formatMoneyPaisa(ex.returned_value_paisa, nf)}</td>
                        <td className="pr-4 text-right font-mono text-xs tabular-nums">{formatMoneyPaisa(ex.replacement_value_paisa, nf)}</td>
                        <td className="text-right font-mono text-xs font-semibold tabular-nums">{formatMoneyPaisa(ex.difference_paisa, nf)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}
