import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import { inputQtyToMilli, inputTakaToPaisa, phase2Api } from '../../lib/phase2-api';
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, labelOf } from '../../lib/phase3-api';
import { phase4Api } from '../../lib/phase4-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { SupplierRow } from '../../types/phase2';
import type { PaymentMethod } from '../../types/phase3';
import type { InventoryItem, PurchaseRow } from '../../types/phase4';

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

export function PurchasesModule({
  lang,
  numeralFormat: nf,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [products, setProducts] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Create purchase form
  const [supplierId, setSupplierId] = useState<string>('');
  const [supplierInvNo, setSupplierInvNo] = useState('');
  const [paidInput, setPaidInput] = useState('0');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<
    Array<{ product_id: number; variant_id: number | null; qty: string; cost: string }>
  >([]);
  const [submitting, setSubmitting] = useState(false);

  // Quick supplier payment modal
  const [payingPurchase, setPayingPurchase] = useState<PurchaseRow | null>(null);
  const [payAmountInput, setPayAmountInput] = useState('');
  const [payModalMethod, setPayModalMethod] = useState<PaymentMethod>('CASH');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pList, inv, supRes] = await Promise.all([
        phase4Api.listPurchases(),
        phase4Api.getInventory(),
        phase2Api.listSuppliers({ limit: 100 }),
      ]);
      setPurchases(pList);
      setProducts(inv.items);
      setSuppliers(supRes.items);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'ক্রয় তথ্য লোড করা যায়নি।'
            : 'Failed to load purchases.'
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addLine = () => {
    const first = products[0];
    if (!first) return;
    setLines((prev) => [
      ...prev,
      {
        product_id: first.id,
        variant_id: null,
        qty: '1',
        cost: String((first.purchase_price_paisa / 100).toFixed(2)),
      },
    ]);
  };

  const computeLineTotal = (qty: string, cost: string) => {
    const qm = parseQtyToMilli(qty) ?? 0;
    const cp = parseMoneyToPaisa(cost) ?? 0;
    return Number((BigInt(qm) * BigInt(cp) + 500n) / 1000n);
  };

  const grandTotalPaisa = lines.reduce((s, l) => s + computeLineTotal(l.qty, l.cost), 0);

  const handleSubmitPurchase = async () => {
    if (lines.length === 0) return;
    const items = [];
    for (const l of lines) {
      const qm = parseQtyToMilli(l.qty);
      const cp = parseMoneyToPaisa(l.cost);
      if (!qm || qm <= 0 || cp === null || cp < 0) {
        setError(lang === 'bn' ? 'সঠিক পরিমাণ ও ক্রয়মূল্য দিন।' : 'Enter valid quantity and cost.');
        return;
      }
      items.push({ product_id: l.product_id, variant_id: l.variant_id, quantity_milli: qm, unit_cost_paisa: cp });
    }
    const paidPaisa = parseMoneyToPaisa(paidInput) ?? 0;

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const created = await phase4Api.createPurchase({
        supplier_id: supplierId ? Number(supplierId) : null,
        supplier_invoice_no: supplierInvNo.trim(),
        notes: notes.trim(),
        auto_confirm: true,
        paid_paisa: paidPaisa,
        payment_method: payMethod,
        items,
      });
      setSuccess(
        lang === 'bn'
          ? `ক্রয় চালান ${created.purchase.purchase_no} পোস্ট হয়েছে। স্টক ও গড় ক্রয়মূল্য (WAC) হালনাগাদ হয়েছে।`
          : `Purchase ${created.purchase.purchase_no} posted. Stock & WAC updated.`
      );
      setShowForm(false);
      setLines([]);
      setSupplierInvNo('');
      setPaidInput('0');
      setNotes('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : 'Failed to post purchase.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!payingPurchase) return;
    const amt = parseMoneyToPaisa(payAmountInput);
    if (!amt || amt <= 0) return;
    setSubmitting(true);
    setError(null);
    try {
      await phase4Api.recordPurchasePayment(payingPurchase.id, {
        method: payModalMethod,
        amount_paisa: amt,
        reference_note: `Payment for ${payingPurchase.purchase_no}`,
      });
      setSuccess(lang === 'bn' ? 'সরবরাহকারী পেমেন্ট সংরক্ষিত হয়েছে।' : 'Supplier payment recorded.');
      setPayingPurchase(null);
      setPayAmountInput('');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : 'Payment failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <AlertBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'ক্রয় এন্ট্রি (স্টক ও WAC ভিত্তি)' : 'Purchase Entry (Stock & WAC Foundation)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'ক্রয় পোস্ট করলে স্টক ও Weighted Average Cost আপডেট হয়; এটি পরিচালন ব্যয় হিসেবে ধরা হয় না।'
              : 'Posting updates stock & Weighted Average Cost. Inventory purchases are NOT recorded as operating expenses.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SecondaryButton type="button" onClick={loadData} className="text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
          </SecondaryButton>
          <PrimaryButton
            type="button"
            onClick={() => {
              setShowForm(!showForm);
              if (!showForm && lines.length === 0) addLine();
            }}
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'bn' ? 'নতুন ক্রয় এন্ট্রি' : 'New Purchase'}</span>
          </PrimaryButton>
        </div>
      </div>

      {showForm && (
        <SectionCard title={lang === 'bn' ? 'নতুন ক্রয় চালান তৈরি করুন' : 'Create Purchase Order'}>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label={lang === 'bn' ? 'সরবরাহকারী' : 'Supplier'}>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'সাধারণ / নগদ ক্রয়' : 'Cash / Walk-in'}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.company_name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'সরবরাহকারী চালান নং' : 'Supplier Invoice No'}>
                <input
                  type="text"
                  value={supplierInvNo}
                  onChange={(e) => setSupplierInvNo(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'নোট' : 'Notes'}>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              {lines.map((l, idx) => {
                const prod = products.find((p) => p.id === l.product_id);
                return (
                  <div key={idx} className="grid gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-12 dark:border-slate-800">
                    <div className="sm:col-span-4">
                      <select
                        value={l.product_id}
                        onChange={(e) => {
                          const pid = Number(e.target.value);
                          const p = products.find((x) => x.id === pid);
                          setLines((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    product_id: pid,
                                    variant_id: null,
                                    cost: p ? (p.purchase_price_paisa / 100).toFixed(2) : '0',
                                  }
                                : row
                            )
                          );
                        }}
                        className={`${inputBaseClass} text-xs`}
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name_bn} ({p.sku})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      {prod && prod.variants.length > 0 ? (
                        <select
                          value={l.variant_id ?? ''}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, variant_id: e.target.value ? Number(e.target.value) : null } : row
                              )
                            )
                          }
                          className={`${inputBaseClass} text-xs`}
                        >
                          <option value="">{lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Variant'}</option>
                          {prod.variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.variant_name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex h-full items-center px-2 text-xs text-slate-400">—</div>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={l.qty}
                        onChange={(e) =>
                          setLines((prev) => prev.map((row, i) => (i === idx ? { ...row, qty: e.target.value } : row)))
                        }
                        placeholder={lang === 'bn' ? 'পরিমাণ' : 'Qty'}
                        className={`${inputBaseClass} font-mono text-xs`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        value={l.cost}
                        onChange={(e) =>
                          setLines((prev) => prev.map((row, i) => (i === idx ? { ...row, cost: e.target.value } : row)))
                        }
                        placeholder={lang === 'bn' ? 'একক দর (৳)' : 'Unit Cost'}
                        className={`${inputBaseClass} font-mono text-xs`}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:col-span-2">
                      <span className="font-mono text-xs font-semibold tabular-nums">
                        {formatMoneyPaisa(computeLineTotal(l.qty, l.cost), nf)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                        aria-label="Remove line"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              <SecondaryButton type="button" onClick={addLine} className="text-xs">
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'আরও পণ্য যোগ করুন' : 'Add Product Line'}</span>
              </SecondaryButton>
            </div>

            <div className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3 dark:border-slate-800">
              <FormField label={lang === 'bn' ? 'তাৎক্ষণিক পরিশোধ (৳)' : 'Paid Now (BDT)'}>
                <input
                  type="text"
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  className={`${inputBaseClass} font-mono`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className={inputBaseClass}
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {labelOf(PAYMENT_METHOD_LABELS, m, lang)}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="flex flex-col items-end justify-end">
                <div className="text-xs text-slate-500">{lang === 'bn' ? 'মোট ক্রয় মূল্য' : 'Purchase Total'}</div>
                <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoneyPaisa(grandTotalPaisa, nf)}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setShowForm(false)}>
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </SecondaryButton>
              <PrimaryButton type="button" disabled={submitting || lines.length === 0} onClick={handleSubmitPurchase}>
                {lang === 'bn' ? 'ক্রয় পোস্ট করুন' : 'Post Purchase'}
              </PrimaryButton>
            </div>
          </div>
        </SectionCard>
      )}

      <SectionCard title={lang === 'bn' ? 'ক্রয় তালিকা' : 'Purchase History'}>
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : purchases.length === 0 ? (
          <EmptyState
            title={lang === 'bn' ? 'এখনও কোনো ক্রয় রেকর্ড নেই' : 'No purchases recorded yet'}
            description={
              lang === 'bn'
                ? 'প্রথম ক্রয় এন্ট্রি যোগ করলে স্টক, গড় ক্রয়মূল্য এবং সরবরাহকারী বাকি স্বয়ংক্রিয়ভাবে হালনাগাদ হবে।'
                : 'Add your first purchase to update stock, weighted average cost, and supplier payable balance.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'চালান ও তারিখ' : 'Purchase No / Date'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'সরবরাহকারী' : 'Supplier'}</th>
                  <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'মোট' : 'Total'}</th>
                  <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'পরিশোধিত' : 'Paid'}</th>
                  <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'বাকি' : 'Due'}</th>
                  <th className="pb-2.5 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                  <th className="pb-2.5 text-right">{lang === 'bn' ? 'কার্যক্রম' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {purchases.map((p) => (
                  <tr key={p.id} className="h-12">
                    <td className="pr-4">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {p.purchase_no}
                      </div>
                      <div className="text-[11px] text-slate-500">{formatDateTime(p.purchased_at, lang, nf)}</div>
                    </td>
                    <td className="pr-4 text-xs text-slate-700 dark:text-slate-300">{p.supplier_name_snapshot}</td>
                    <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatMoneyPaisa(p.total_paisa, nf)}
                    </td>
                    <td className="pr-4 text-right font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatMoneyPaisa(p.paid_paisa, nf)}
                    </td>
                    <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums text-red-600 dark:text-red-400">
                      {formatMoneyPaisa(p.due_paisa, nf)}
                    </td>
                    <td className={`pr-4 text-xs font-medium ${PAYMENT_STATUS_LABELS[p.payment_status].colorClass}`}>
                      {labelOf(PAYMENT_STATUS_LABELS, p.payment_status, lang)}
                    </td>
                    <td className="text-right">
                      {p.due_paisa > 0 && p.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingPurchase(p);
                            setPayAmountInput((p.due_paisa / 100).toFixed(2));
                          }}
                          className="text-xs font-semibold text-[#0A7B9C] hover:underline dark:text-[#1FBBE8] cursor-pointer"
                        >
                          {lang === 'bn' ? 'পেমেন্ট' : 'Pay Due'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {payingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? `পেমেন্ট প্রদান: ${payingPurchase.purchase_no}` : `Pay Purchase: ${payingPurchase.purchase_no}`}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'bn' ? 'বকেয়া:' : 'Remaining Due:'}{' '}
              <strong className="font-mono">{formatMoneyPaisa(payingPurchase.due_paisa, nf)}</strong>
            </p>
            <FormField label={lang === 'bn' ? 'পরিমাণ (৳)' : 'Amount (BDT)'} required>
              <input
                type="text"
                value={payAmountInput}
                onChange={(e) => setPayAmountInput(e.target.value)}
                className={`${inputBaseClass} font-mono`}
              />
            </FormField>
            <FormField label={lang === 'bn' ? 'মাধ্যম' : 'Method'}>
              <select
                value={payModalMethod}
                onChange={(e) => setPayModalMethod(e.target.value as PaymentMethod)}
                className={inputBaseClass}
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {labelOf(PAYMENT_METHOD_LABELS, m, lang)}
                  </option>
                ))}
              </select>
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setPayingPurchase(null)}>
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </SecondaryButton>
              <PrimaryButton type="button" disabled={submitting} onClick={handleRecordPayment}>
                {lang === 'bn' ? 'পরিশোধ নিশ্চিত' : 'Confirm Payment'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
