import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, RotateCcw } from 'lucide-react';
import { ClientApiError } from '../../lib/api';
import { inputTakaToPaisa, paisaToInputTaka, phase2Api } from '../../lib/phase2-api';
import {
  bpsToInputPercent,
  calcDiscountPaisa,
  calcGrossLinePaisa,
  calcTaxPaisa,
  inputPercentToBps,
  makeIdempotencyKey,
  phase3Api,
} from '../../lib/phase3-api';
import { AlertBanner, ConfirmDialog } from '../../components/ui/Primitives';
import { formatMoneyPaisa } from '../../i18n/translations';
import { InvoicePreviewModal } from '../sales/InvoicePreviewModal';
import { PosCart } from './PosCart';
import { PosCustomerSelector, type SelectedPosCustomer } from './PosCustomerSelector';
import { PosPaymentPanel, type PaymentEntryInput } from './PosPaymentPanel';
import { PosProductSearch } from './PosProductSearch';
import type { Language, NumeralFormat } from '../../types/app';
import type { CategoryRow } from '../../types/phase2';
import type {
  BillingSettings,
  CartItem,
  DiscountType,
  PosCatalogProduct,
  PosVariant,
  SaleDetail,
  TaxMode,
} from '../../types/phase3';

interface PosModuleProps {
  lang: Language;
  numeralFormat: NumeralFormat;
  editingDraftId: number | null;
  onDraftLoadedOrCleared: () => void;
  onSaleCompleted: () => void;
}

function makeDefaultPaymentRow(): PaymentEntryInput {
  return {
    id: `pm-${Date.now()}`,
    method: 'CASH',
    amount_paisa: 0,
    amount_raw: '',
    reference_note: '',
  };
}

export function PosModule({
  lang,
  numeralFormat,
  editingDraftId,
  onDraftLoadedOrCleared,
  onSaleCompleted,
}: PosModuleProps) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const discountInputRef = useRef<HTMLInputElement | null>(null);
  const paymentAmountRef = useRef<HTMLInputElement | null>(null);
  const submittingRef = useRef(false);

  const [settings, setSettings] = useState<BillingSettings>({
    tax_enabled: 0,
    tax_rate_bps: 0,
    tax_mode: 'EXCLUSIVE',
    tax_label: 'VAT',
    allow_price_edit_pos: 1,
    allow_negative_stock: 0,
    allow_credit_sales: 1,
    invoice_paper_format: 'A4',
    invoice_terms_bn: '',
    invoice_terms_en: '',
    owner_name: '',
  });
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [products, setProducts] = useState<PosCatalogProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  // Cart & checkout state
  const [draftId, setDraftId] = useState<number | null>(null);
  const [draftInvoiceNo, setDraftInvoiceNo] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customer, setCustomer] = useState<SelectedPosCustomer | null>(null);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);

  const [overallDiscountType, setOverallDiscountType] = useState<DiscountType>('FIXED');
  const [overallDiscountRaw, setOverallDiscountRaw] = useState('');
  const [applyTax, setApplyTax] = useState(false);
  const [taxRateBps, setTaxRateBps] = useState(0);
  const [taxMode, setTaxMode] = useState<TaxMode>('EXCLUSIVE');
  const [additionalChargesRaw, setAdditionalChargesRaw] = useState('');
  const [payments, setPayments] = useState<PaymentEntryInput[]>([makeDefaultPaymentRow()]);
  const [notes, setNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [confirmPostOpen, setConfirmPostOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<SaleDetail | null>(null);

  const loadSettingsAndCategories = useCallback(async () => {
    try {
      const [cfg, cats] = await Promise.all([
        phase3Api.getBillingSettings(),
        phase2Api.listCategories(),
      ]);
      setSettings(cfg);
      setCategories(cats);
      if (!editingDraftId) {
        setApplyTax(cfg.tax_enabled === 1);
        setTaxRateBps(cfg.tax_rate_bps);
        setTaxMode(cfg.tax_mode);
      }
    } catch {
      // Keep defaults on transient error
    }
  }, [editingDraftId]);

  const loadCatalog = useCallback(async (q: string, catId: number | null) => {
    setLoadingCatalog(true);
    try {
      const list = await phase3Api.getPosCatalog(q, catId);
      setProducts(list);
    } catch {
      // Ignore transient error
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadSettingsAndCategories();
  }, [loadSettingsAndCategories]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      loadCatalog(query, selectedCategoryId);
    }, 120);
    return () => window.clearTimeout(t);
  }, [query, selectedCategoryId, loadCatalog]);

  // Load draft sale when routed from Sales table
  useEffect(() => {
    if (!editingDraftId) return;
    let active = true;
    phase3Api
      .getSale(editingDraftId)
      .then((detail) => {
        if (!active) return;
        if (detail.sale.status !== 'DRAFT') {
          setError(
            lang === 'bn'
              ? 'শুধুমাত্র খসড়া (Draft) চালান POS-এ সম্পাদনা করা যাবে।'
              : 'Only draft sales can be edited in POS.'
          );
          onDraftLoadedOrCleared();
          return;
        }
        setDraftId(detail.sale.id);
        setDraftInvoiceNo(detail.sale.invoice_no);
        setCustomer(
          detail.sale.customer_id
            ? {
                id: detail.sale.customer_id,
                name: detail.sale.customer_name_snapshot,
                phone: detail.sale.customer_phone_snapshot,
              }
            : null
        );
        setCart(
          detail.items.map((it) => ({
            key: `${it.product_id}-${it.variant_id ?? 0}`,
            product_id: it.product_id,
            variant_id: it.variant_id,
            name_bn: it.product_name_snapshot,
            name_en: it.product_name_snapshot,
            variant_name: it.variant_name_snapshot,
            sku: it.sku_snapshot,
            unit_symbol_bn: it.unit_symbol_snapshot,
            unit_symbol_en: it.unit_symbol_snapshot,
            allow_fraction: 1,
            available_stock_milli: it.quantity_milli,
            quantity_milli: it.quantity_milli,
            unit_price_paisa: it.unit_price_paisa,
            discount_type: it.discount_type,
            discount_value: it.discount_value,
          }))
        );
        setOverallDiscountType(detail.sale.overall_discount_type);
        setOverallDiscountRaw(
          detail.sale.overall_discount_value === 0
            ? ''
            : detail.sale.overall_discount_type === 'FIXED'
              ? paisaToInputTaka(detail.sale.overall_discount_value)
              : bpsToInputPercent(detail.sale.overall_discount_value)
        );
        setApplyTax(detail.sale.tax_rate_bps > 0);
        setTaxRateBps(detail.sale.tax_rate_bps);
        setTaxMode(detail.sale.tax_mode);
        setAdditionalChargesRaw(
          detail.sale.additional_charges_paisa > 0
            ? paisaToInputTaka(detail.sale.additional_charges_paisa)
            : ''
        );
        setNotes(detail.sale.notes || '');
        setSuccess(
          lang === 'bn'
            ? `খসড়া চালান ${detail.sale.invoice_no} লোড করা হয়েছে।`
            : `Loaded draft ${detail.sale.invoice_no}.`
        );
        onDraftLoadedOrCleared();
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ClientApiError
            ? lang === 'bn'
              ? err.payload.message_bn
              : err.payload.message_en
            : lang === 'bn'
              ? 'খসড়া চালান লোড করা যায়নি।'
              : 'Failed to load draft sale.'
        );
      });
    return () => {
      active = false;
    };
  }, [editingDraftId, lang, onDraftLoadedOrCleared]);

  const resetPos = useCallback(() => {
    setDraftId(null);
    setDraftInvoiceNo(null);
    setCart([]);
    setCustomer(null);
    setOverallDiscountType('FIXED');
    setOverallDiscountRaw('');
    setApplyTax(settings.tax_enabled === 1);
    setTaxRateBps(settings.tax_rate_bps);
    setTaxMode(settings.tax_mode);
    setAdditionalChargesRaw('');
    setPayments([makeDefaultPaymentRow()]);
    setNotes('');
    setError(null);
  }, [settings]);

  const addToCart = useCallback(
    (product: PosCatalogProduct, variant: PosVariant | null) => {
      const key = `${product.id}-${variant?.id ?? 0}`;
      const stock = variant ? variant.stock_qty_milli : product.stock_qty_milli;
      const unitPrice =
        variant?.sale_price_override_paisa ?? product.sale_price_paisa;

      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          const nextQty = existing.quantity_milli + 1000;
          if (settings.allow_negative_stock !== 1 && nextQty > stock) {
            setError(
              lang === 'bn'
                ? `"${product.name_bn}" পণ্যের পর্যাপ্ত স্টক নেই।`
                : `Insufficient stock for "${product.name_en || product.name_bn}".`
            );
            return prev;
          }
          setError(null);
          return prev.map((i) =>
            i.key === key ? { ...i, quantity_milli: nextQty, available_stock_milli: stock } : i
          );
        }
        if (settings.allow_negative_stock !== 1 && stock < 1000 && stock <= 0) {
          setError(
            lang === 'bn'
              ? `"${product.name_bn}" পণ্যের স্টক শূন্য।`
              : `"${product.name_en || product.name_bn}" is out of stock.`
          );
          return prev;
        }
        setError(null);
        const initialQty = stock >= 1000 || settings.allow_negative_stock === 1 ? 1000 : stock;
        return [
          ...prev,
          {
            key,
            product_id: product.id,
            variant_id: variant?.id ?? null,
            name_bn: product.name_bn,
            name_en: product.name_en,
            variant_name: variant?.variant_name ?? '',
            sku: variant?.sku ?? product.sku,
            unit_symbol_bn: product.unit_symbol_bn,
            unit_symbol_en: product.unit_symbol_en,
            allow_fraction: product.allow_fraction,
            available_stock_milli: stock,
            quantity_milli: initialQty,
            unit_price_paisa: unitPrice,
            discount_type: 'FIXED',
            discount_value: 0,
          },
        ];
      });
    },
    [lang, settings.allow_negative_stock]
  );

  // Live exact BigInt totals matching server/phase3-services.ts
  const totals = useMemo(() => {
    let subtotalPaisa = 0;
    let itemDiscountPaisa = 0;
    for (const item of cart) {
      const gross = calcGrossLinePaisa(item.quantity_milli, item.unit_price_paisa);
      const disc = calcDiscountPaisa(gross, item.discount_type, item.discount_value);
      subtotalPaisa += gross;
      itemDiscountPaisa += disc;
    }
    const afterItem = Math.max(0, subtotalPaisa - itemDiscountPaisa);
    const overallRawVal =
      overallDiscountType === 'FIXED'
        ? inputTakaToPaisa(overallDiscountRaw)
        : inputPercentToBps(overallDiscountRaw);
    const overallDiscountValue =
      Number.isNaN(overallRawVal) || overallRawVal < 0 ? 0 : overallRawVal;
    const overallDiscountPaisa = calcDiscountPaisa(
      afterItem,
      overallDiscountType,
      overallDiscountValue
    );
    const taxableBase = Math.max(0, afterItem - overallDiscountPaisa);
    const taxPaisa = applyTax ? calcTaxPaisa(taxableBase, taxRateBps, taxMode) : 0;
    const chargesParsed = inputTakaToPaisa(additionalChargesRaw);
    const additionalChargesPaisa =
      Number.isNaN(chargesParsed) || chargesParsed < 0 ? 0 : chargesParsed;
    const grandTotalPaisa =
      taxMode === 'INCLUSIVE'
        ? taxableBase + additionalChargesPaisa
        : taxableBase + taxPaisa + additionalChargesPaisa;

    return {
      subtotalPaisa,
      itemDiscountPaisa,
      overallDiscountValue,
      overallDiscountPaisa,
      taxPaisa,
      additionalChargesPaisa,
      grandTotalPaisa,
    };
  }, [cart, overallDiscountType, overallDiscountRaw, applyTax, taxRateBps, taxMode, additionalChargesRaw]);

  const buildDraftPayload = useCallback(() => {
    return {
      customer_id: customer?.id ?? null,
      items: cart.map((i) => ({
        product_id: i.product_id,
        variant_id: i.variant_id,
        quantity_milli: i.quantity_milli,
        unit_price_paisa: i.unit_price_paisa,
        discount_type: i.discount_type,
        discount_value: i.discount_value,
      })),
      overall_discount_type: overallDiscountType,
      overall_discount_value: totals.overallDiscountValue,
      additional_charges_paisa: totals.additionalChargesPaisa,
      apply_tax: applyTax,
      tax_rate_bps: taxRateBps,
      tax_mode: taxMode,
      notes: notes.trim(),
    };
  }, [customer, cart, overallDiscountType, totals, applyTax, taxRateBps, taxMode, notes]);

  const handleSaveDraft = useCallback(async () => {
    if (cart.length === 0 || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = buildDraftPayload();
      const saved = draftId
        ? await phase3Api.updateDraftSale(draftId, payload)
        : await phase3Api.createDraftSale({
            ...payload,
            idempotency_key: makeIdempotencyKey('draft'),
          });
      setDraftId(saved.sale.id);
      setDraftInvoiceNo(saved.sale.invoice_no);
      setSuccess(
        lang === 'bn'
          ? `খসড়া চালান ${saved.sale.invoice_no} সংরক্ষিত হয়েছে (স্টক কর্তন হয়নি)।`
          : `Saved draft ${saved.sale.invoice_no} (stock untouched).`
      );
      onSaleCompleted();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'খসড়া সংরক্ষণ করা যায়নি।'
            : 'Failed to save draft.'
      );
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }, [cart.length, buildDraftPayload, draftId, lang, onSaleCompleted]);

  const handleCompleteSale = useCallback(async () => {
    if (cart.length === 0 || submittingRef.current) return;
    const totalPaid = payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0);
    if (totalPaid > totals.grandTotalPaisa) {
      setError(
        lang === 'bn'
          ? 'পরিশোধিত টাকা মোট বিলের চেয়ে বেশি হতে পারবে না।'
          : 'Total payment cannot exceed grand total.'
      );
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = buildDraftPayload();
      const draft = draftId
        ? await phase3Api.updateDraftSale(draftId, payload)
        : await phase3Api.createDraftSale({
            ...payload,
            idempotency_key: makeIdempotencyKey('pos-draft'),
          });

      // Remember draft ID so if posting fails (e.g., stock issue), user doesn't create orphan duplicates
      setDraftId(draft.sale.id);
      setDraftInvoiceNo(draft.sale.invoice_no);

      const posted = await phase3Api.postSale(draft.sale.id, {
        idempotency_key: makeIdempotencyKey(`post-${draft.sale.id}`),
        payments: payments
          .filter((p) => p.amount_paisa > 0)
          .map((p) => ({
            method: p.method,
            amount_paisa: p.amount_paisa,
            reference_note: p.reference_note,
          })),
      });

      setSuccess(
        lang === 'bn'
          ? `চালান ${posted.sale.invoice_no} সফলভাবে পোস্ট হয়েছে!`
          : `Sale ${posted.sale.invoice_no} posted successfully!`
      );
      setPreviewInvoice(posted);
      resetPos();
      loadCatalog(query, selectedCategoryId);
      onSaleCompleted();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'বিক্রয় সম্পন্ন করা যায়নি।'
            : 'Failed to complete sale.'
      );
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }, [
    cart.length,
    payments,
    totals.grandTotalPaisa,
    buildDraftPayload,
    draftId,
    lang,
    resetPos,
    loadCatalog,
    query,
    selectedCategoryId,
    onSaleCompleted,
  ]);

  const requestCompleteSale = useCallback(() => {
    if (cart.length === 0 || busy || submittingRef.current) return;
    const totalPaid = payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0);
    if (totalPaid > totals.grandTotalPaisa) {
      setError(
        lang === 'bn'
          ? 'পরিশোধিত টাকা মোট বিলের চেয়ে বেশি হতে পারবে না।'
          : 'Total payment cannot exceed grand total.'
      );
      return;
    }
    if (totals.grandTotalPaisa - totalPaid > 0 && settings.allow_credit_sales !== 1) {
      setError(
        lang === 'bn'
          ? 'সেটিংসে বাকি বিক্রয় বন্ধ আছে। সম্পূর্ণ টাকা গ্রহণ করুন।'
          : 'Credit sales are disabled in Billing Settings.'
      );
      return;
    }
    setConfirmPostOpen(true);
  }, [cart.length, busy, payments, totals.grandTotalPaisa, settings.allow_credit_sales, lang]);

  // POS keyboard shortcuts (F2 Search, F4 Customer, F6 Discount, F8 Complete Sale, F9 Payment, Esc Close/Clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setCustomerPickerOpen(true);
      } else if (e.key === 'F6') {
        e.preventDefault();
        discountInputRef.current?.focus();
      } else if (e.key === 'F9') {
        e.preventDefault();
        paymentAmountRef.current?.focus();
      } else if (e.key === 'F8') {
        e.preventDefault();
        if (!busy && cart.length > 0 && !previewInvoice && !customerPickerOpen && !confirmPostOpen) {
          requestCompleteSale();
        }
      } else if (e.key === 'Escape') {
        if (confirmPostOpen) {
          setConfirmPostOpen(false);
        } else if (previewInvoice) {
          setPreviewInvoice(null);
        } else if (customerPickerOpen) {
          setCustomerPickerOpen(false);
        } else if (query) {
          setQuery('');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, cart.length, previewInvoice, customerPickerOpen, confirmPostOpen, query, requestCompleteSale]);

  return (
    <div className="space-y-4">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'বিক্রয় ও পিওএস (POS)' : 'Sales & Point of Sale'}
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <Keyboard className="h-3.5 w-3.5" />
            <span className="font-mono">F2</span> {lang === 'bn' ? 'খুঁজুন' : 'Search'} ·{' '}
            <span className="font-mono">F4</span> {lang === 'bn' ? 'ক্রেতা' : 'Customer'} ·{' '}
            <span className="font-mono">F6</span> {lang === 'bn' ? 'ছাড়' : 'Discount'} ·{' '}
            <span className="font-mono">F8</span> {lang === 'bn' ? 'সম্পন্ন' : 'Complete'} ·{' '}
            <span className="font-mono">F9</span> {lang === 'bn' ? 'পেমেন্ট' : 'Pay'}
          </p>
        </div>

        {(draftInvoiceNo || cart.length > 0) && (
          <div className="flex items-center gap-3">
            {draftInvoiceNo && (
              <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400">
                {lang === 'bn' ? 'খসড়া:' : 'Draft:'} {draftInvoiceNo}
              </span>
            )}
            <button
              type="button"
              onClick={resetPos}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'নতুন চালান' : 'New Sale'}
            </button>
          </div>
        )}
      </div>

      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && (
        <AlertBanner variant="success" message={success} onDismiss={() => setSuccess(null)} />
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <PosProductSearch
            lang={lang}
            numeralFormat={numeralFormat}
            searchInputRef={searchInputRef}
            query={query}
            onQueryChange={setQuery}
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
            products={products}
            loading={loadingCatalog}
            allowNegativeStock={settings.allow_negative_stock === 1}
            onAddToCart={addToCart}
          />
        </div>

        <div className="flex flex-col gap-3 lg:col-span-5">
          <PosCustomerSelector
            lang={lang}
            selectedCustomer={customer}
            onSelectCustomer={setCustomer}
            pickerOpen={customerPickerOpen}
            onPickerOpenChange={setCustomerPickerOpen}
          />

          <PosCart
            lang={lang}
            numeralFormat={numeralFormat}
            items={cart}
            allowPriceEdit={settings.allow_price_edit_pos === 1}
            onUpdateQty={(key, nextMilli) => {
              setCart((prev) =>
                prev.map((i) => (i.key === key ? { ...i, quantity_milli: nextMilli } : i))
              );
            }}
            onUpdatePrice={(key, nextPricePaisa) => {
              setCart((prev) =>
                prev.map((i) => (i.key === key ? { ...i, unit_price_paisa: nextPricePaisa } : i))
              );
            }}
            onUpdateDiscount={(key, type, value) => {
              setCart((prev) =>
                prev.map((i) =>
                  i.key === key ? { ...i, discount_type: type, discount_value: value } : i
                )
              );
            }}
            onRemoveItem={(key) => setCart((prev) => prev.filter((i) => i.key !== key))}
            onClearCart={() => setCart([])}
          />

          <PosPaymentPanel
            lang={lang}
            numeralFormat={numeralFormat}
            settings={settings}
            subtotalPaisa={totals.subtotalPaisa}
            itemDiscountPaisa={totals.itemDiscountPaisa}
            overallDiscountType={overallDiscountType}
            overallDiscountRaw={overallDiscountRaw}
            overallDiscountPaisa={totals.overallDiscountPaisa}
            onOverallDiscountTypeChange={setOverallDiscountType}
            onOverallDiscountRawChange={setOverallDiscountRaw}
            discountInputRef={discountInputRef}
            applyTax={applyTax}
            onApplyTaxChange={setApplyTax}
            taxRateBps={taxRateBps}
            taxMode={taxMode}
            taxPaisa={totals.taxPaisa}
            additionalChargesRaw={additionalChargesRaw}
            onAdditionalChargesRawChange={setAdditionalChargesRaw}
            grandTotalPaisa={totals.grandTotalPaisa}
            payments={payments}
            onPaymentsChange={setPayments}
            paymentAmountRef={paymentAmountRef}
            notes={notes}
            onNotesChange={setNotes}
            editingInvoiceNo={draftInvoiceNo}
            busy={busy}
            disabled={cart.length === 0}
            onSaveDraft={handleSaveDraft}
            onCompleteSale={requestCompleteSale}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirmPostOpen}
        title={lang === 'bn' ? 'বিক্রয় পোস্ট নিশ্চিত করুন' : 'Confirm Posting Sale'}
        description={
          lang === 'bn'
            ? `${customer ? customer.name : 'নগদ ক্রেতা'} — মোট বিল ${formatMoneyPaisa(totals.grandTotalPaisa, numeralFormat)}, পরিশোধিত ${formatMoneyPaisa(
                payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0),
                numeralFormat
              )}, বাকি ${formatMoneyPaisa(
                Math.max(
                  0,
                  totals.grandTotalPaisa -
                    payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0)
                ),
                numeralFormat
              )}। পোস্ট করার পর স্টক ও হিসাব স্বয়ংক্রিয়ভাবে আপডেট হবে।`
            : `${customer ? customer.name : 'Walk-in Customer'} — Total ${formatMoneyPaisa(totals.grandTotalPaisa, numeralFormat)}, Paid ${formatMoneyPaisa(
                payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0),
                numeralFormat
              )}, Due ${formatMoneyPaisa(
                Math.max(
                  0,
                  totals.grandTotalPaisa -
                    payments.reduce((acc, p) => acc + Math.max(0, p.amount_paisa), 0)
                ),
                numeralFormat
              )}. Posting atomically deducts stock and records payments.`
        }
        confirmLabel={lang === 'bn' ? 'হ্যাঁ, পোস্ট করুন' : 'Yes, Post Sale'}
        cancelLabel={lang === 'bn' ? 'ফিরে যান' : 'Cancel'}
        busy={busy}
        onCancel={() => setConfirmPostOpen(false)}
        onConfirm={() => {
          setConfirmPostOpen(false);
          handleCompleteSale();
        }}
      />

      <InvoicePreviewModal
        detail={previewInvoice}
        lang={lang}
        numeralFormat={numeralFormat}
        defaultPaperFormat={settings.invoice_paper_format}
        onClose={() => setPreviewInvoice(null)}
      />
    </div>
  );
}
