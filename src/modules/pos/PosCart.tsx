import React, { useState } from 'react';
import { Minus, Percent, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { formatMoneyPaisa } from '../../i18n/translations';
import {
  formatMilliQty,
  inputQtyToMilli,
  inputTakaToPaisa,
  paisaToInputTaka,
} from '../../lib/phase2-api';
import {
  bpsToInputPercent,
  calcDiscountPaisa,
  calcGrossLinePaisa,
  inputPercentToBps,
} from '../../lib/phase3-api';
import { FormField, inputBaseClass, PrimaryButton, SecondaryButton } from '../../components/ui/Primitives';
import type { Language, NumeralFormat } from '../../types/app';
import type { CartItem, DiscountType } from '../../types/phase3';

interface PosCartProps {
  lang: Language;
  numeralFormat: NumeralFormat;
  items: CartItem[];
  allowPriceEdit: boolean;
  onUpdateQty: (key: string, nextMilli: number) => void;
  onUpdatePrice: (key: string, nextPricePaisa: number) => void;
  onUpdateDiscount: (key: string, type: DiscountType, value: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
}

export function PosCart({
  lang,
  numeralFormat,
  items,
  allowPriceEdit,
  onUpdateQty,
  onUpdatePrice,
  onUpdateDiscount,
  onRemoveItem,
  onClearCart,
}: PosCartProps) {
  const [discountItemKey, setDiscountItemKey] = useState<string | null>(null);
  const [discType, setDiscType] = useState<DiscountType>('FIXED');
  const [discRaw, setDiscRaw] = useState('');
  const [discError, setDiscError] = useState<string | null>(null);

  const editingItem = items.find((i) => i.key === discountItemKey) ?? null;

  const openDiscountModal = (item: CartItem) => {
    setDiscountItemKey(item.key);
    setDiscType(item.discount_type);
    setDiscRaw(
      item.discount_value === 0
        ? ''
        : item.discount_type === 'FIXED'
          ? paisaToInputTaka(item.discount_value)
          : bpsToInputPercent(item.discount_value)
    );
    setDiscError(null);
  };

  const applyItemDiscount = () => {
    if (!editingItem) return;
    const gross = calcGrossLinePaisa(editingItem.quantity_milli, editingItem.unit_price_paisa);
    if (discType === 'FIXED') {
      const val = inputTakaToPaisa(discRaw);
      if (Number.isNaN(val) || val < 0) {
        setDiscError(lang === 'bn' ? 'সঠিক টাকার পরিমাণ দিন।' : 'Enter a valid amount.');
        return;
      }
      if (val > gross) {
        setDiscError(
          lang === 'bn' ? 'ছাড় মূল দামের বেশি হতে পারবে না।' : 'Discount cannot exceed line total.'
        );
        return;
      }
      onUpdateDiscount(editingItem.key, 'FIXED', val);
    } else {
      const bps = inputPercentToBps(discRaw);
      if (Number.isNaN(bps) || bps < 0 || bps > 10000) {
        setDiscError(
          lang === 'bn' ? 'শতকরা ছাড় ০ থেকে ১০০% এর মধ্যে দিন।' : 'Enter percent between 0 and 100.'
        );
        return;
      }
      onUpdateDiscount(editingItem.key, 'PERCENT', bps);
    }
    setDiscountItemKey(null);
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-4 w-4 text-[#0A7B9C] dark:text-[#1FBBE8]" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'bn' ? 'বিক্রয় ঝুড়ি' : 'Sale Cart'}
            <span className="ml-1.5 font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
              ({items.length})
            </span>
          </h3>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className="text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-400 cursor-pointer"
          >
            {lang === 'bn' ? 'সব মুছুন' : 'Clear all'}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex min-h-[160px] flex-col items-center justify-center p-6 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            {lang === 'bn' ? 'ঝুড়ি বর্তমানে খালি' : 'Cart is empty'}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            {lang === 'bn'
              ? 'বাম পাশের তালিকা থেকে পণ্য নির্বাচন করুন বা বারকোড স্ক্যান করুন।'
              : 'Click a product or scan a barcode to add items.'}
          </p>
        </div>
      ) : (
        <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {items.map((item) => {
            const gross = calcGrossLinePaisa(item.quantity_milli, item.unit_price_paisa);
            const disc = calcDiscountPaisa(gross, item.discount_type, item.discount_value);
            const net = gross - disc;
            const unitSym = lang === 'bn' ? item.unit_symbol_bn : item.unit_symbol_en;
            const qtyText = formatMilliQty(item.quantity_milli, 'en');

            return (
              <div key={item.key} className="space-y-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'bn' ? item.name_bn : item.name_en || item.name_bn}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{item.sku}</span>
                      {item.variant_name ? ` · ${item.variant_name}` : ''}
                      {' · '}
                      <span className="tabular-nums">
                        {lang === 'bn' ? 'স্টক' : 'Stock'}:{' '}
                        {formatMilliQty(item.available_stock_milli, numeralFormat)} {unitSym}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.key)}
                    aria-label={lang === 'bn' ? 'সরিয়ে ফেলুন' : 'Remove item'}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Qty Stepper */}
                  <div className="flex items-center rounded-lg border border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQty(item.key, Math.max(1000, item.quantity_milli - 1000))
                      }
                      aria-label="Decrease quantity"
                      className="px-2 py-1 text-slate-600 hover:text-slate-900 dark:text-slate-300 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={qtyText}
                      onChange={(e) => {
                        const milli = inputQtyToMilli(e.target.value);
                        if (!Number.isNaN(milli) && milli > 0) {
                          onUpdateQty(item.key, milli);
                        }
                      }}
                      className="w-12 border-x border-slate-300 bg-white py-1 text-center font-mono text-xs font-semibold tabular-nums text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.key, item.quantity_milli + 1000)}
                      aria-label="Increase quantity"
                      className="px-2 py-1 text-slate-600 hover:text-slate-900 dark:text-slate-300 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Unit price */}
                  {allowPriceEdit ? (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-400">৳</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        defaultValue={paisaToInputTaka(item.unit_price_paisa)}
                        key={`${item.key}-${item.unit_price_paisa}`}
                        onBlur={(e) => {
                          const p = inputTakaToPaisa(e.target.value);
                          if (!Number.isNaN(p) && p >= 0) {
                            onUpdatePrice(item.key, p);
                          }
                        }}
                        className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900 focus:border-[#0A7B9C] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  ) : (
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      × {formatMoneyPaisa(item.unit_price_paisa, numeralFormat)}
                    </span>
                  )}

                  {/* Discount trigger */}
                  <button
                    type="button"
                    onClick={() => openDiscountModal(item)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                      disc > 0
                        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Percent className="h-3 w-3" />
                    {disc > 0 ? `-${formatMoneyPaisa(disc, numeralFormat)}` : lang === 'bn' ? 'ছাড়' : 'Disc'}
                  </button>

                  {/* Line total */}
                  <span className="min-w-[74px] text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoneyPaisa(net, numeralFormat)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Item Discount Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? 'পণ্যের ছাড় নির্ধারণ' : 'Item Discount'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? editingItem.name_bn : editingItem.name_en || editingItem.name_bn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiscountItemKey(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDiscType('FIXED');
                    setDiscError(null);
                  }}
                  className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                    discType === 'FIXED'
                      ? 'border-[#0A7B9C] bg-sky-50 text-[#0A7B9C] dark:border-[#1FBBE8] dark:bg-sky-950/40 dark:text-[#1FBBE8]'
                      : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  {lang === 'bn' ? 'নির্দিষ্ট টাকা (৳)' : 'Fixed Amount (৳)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiscType('PERCENT');
                    setDiscError(null);
                  }}
                  className={`rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                    discType === 'PERCENT'
                      ? 'border-[#0A7B9C] bg-sky-50 text-[#0A7B9C] dark:border-[#1FBBE8] dark:bg-sky-950/40 dark:text-[#1FBBE8]'
                      : 'border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  {lang === 'bn' ? 'শতকরা (%)' : 'Percent (%)'}
                </button>
              </div>
              <FormField
                label={
                  discType === 'FIXED'
                    ? lang === 'bn'
                      ? 'ছাড়ের পরিমাণ (৳)'
                      : 'Discount Amount (৳)'
                    : lang === 'bn'
                      ? 'ছাড়ের হার (%)'
                      : 'Discount Percent (%)'
                }
                error={discError ?? undefined}
              >
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={discRaw}
                  onChange={(e) => setDiscRaw(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyItemDiscount();
                  }}
                  placeholder={discType === 'FIXED' ? '0.00' : '0'}
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
              </FormField>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setDiscountItemKey(null)}>
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </SecondaryButton>
              <PrimaryButton type="button" onClick={applyItemDiscount}>
                {lang === 'bn' ? 'প্রয়োগ করুন' : 'Apply'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
