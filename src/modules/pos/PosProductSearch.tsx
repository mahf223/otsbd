import React, { useState } from 'react';
import { Barcode, Package, Plus, Search, X } from 'lucide-react';
import { formatMoneyPaisa } from '../../i18n/translations';
import { formatMilliQty } from '../../lib/phase2-api';
import { inputBaseClass } from '../../components/ui/Primitives';
import { AssetImage } from '../../components/ui/AssetImage';
import type { Language, NumeralFormat } from '../../types/app';
import type { CategoryRow } from '../../types/phase2';
import type { PosCatalogProduct, PosVariant } from '../../types/phase3';

interface PosProductSearchProps {
  lang: Language;
  numeralFormat: NumeralFormat;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  query: string;
  onQueryChange: (val: string) => void;
  categories: CategoryRow[];
  selectedCategoryId: number | null;
  onSelectCategory: (id: number | null) => void;
  products: PosCatalogProduct[];
  loading: boolean;
  allowNegativeStock: boolean;
  onAddToCart: (product: PosCatalogProduct, variant: PosVariant | null) => void;
}

export function PosProductSearch({
  lang,
  numeralFormat,
  searchInputRef,
  query,
  onQueryChange,
  categories,
  selectedCategoryId,
  onSelectCategory,
  products,
  loading,
  allowNegativeStock,
  onAddToCart,
}: PosProductSearchProps) {
  const [variantModalProduct, setVariantModalProduct] = useState<PosCatalogProduct | null>(null);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !query.trim()) return;
    const term = query.trim().toLowerCase();

    // Check exact barcode or SKU match across products and variants
    for (const product of products) {
      for (const variant of product.variants) {
        if (
          (variant.barcode && variant.barcode.toLowerCase() === term) ||
          variant.sku.toLowerCase() === term
        ) {
          e.preventDefault();
          onAddToCart(product, variant);
          onQueryChange('');
          return;
        }
      }
      if (
        (product.barcode && product.barcode.toLowerCase() === term) ||
        product.sku.toLowerCase() === term
      ) {
        e.preventDefault();
        if (product.variants.length > 0) {
          setVariantModalProduct(product);
        } else {
          onAddToCart(product, null);
          onQueryChange('');
        }
        return;
      }
    }

    // If only 1 result matched the search, add it directly
    if (products.length === 1) {
      e.preventDefault();
      const single = products[0];
      if (single.variants.length > 0) {
        setVariantModalProduct(single);
      } else {
        onAddToCart(single, null);
        onQueryChange('');
      }
    }
  };

  const handleProductClick = (product: PosCatalogProduct) => {
    if (product.variants.length > 0) {
      setVariantModalProduct(product);
      return;
    }
    onAddToCart(product, null);
  };

  return (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      {/* Search + Category Row */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={
              lang === 'bn'
                ? 'পণ্যের নাম, SKU বা বারকোড স্ক্যান করুন... (F2)'
                : 'Search name, SKU or scan barcode... (F2)'
            }
            className={`${inputBaseClass} pl-9 pr-14`}
          />
          <div className="pointer-events-none absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[11px] font-medium text-slate-400">
            <Barcode className="h-3.5 w-3.5" />
            <span className="font-mono">F2</span>
          </div>
        </div>
        <select
          aria-label={lang === 'bn' ? 'ক্যাটাগরি ফিল্টার' : 'Category filter'}
          value={selectedCategoryId ?? ''}
          onChange={(e) => onSelectCategory(e.target.value ? Number(e.target.value) : null)}
          className={`${inputBaseClass} sm:w-48`}
        >
          <option value="">{lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {lang === 'bn' ? cat.name_bn : cat.name_en || cat.name_bn}
            </option>
          ))}
        </select>
      </div>

      {/* Product Grid */}
      <div className="min-h-[300px] flex-1 overflow-y-auto pr-0.5">
        {loading ? (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
            <Package className="mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'কোনো সক্রিয় পণ্য পাওয়া যায়নি' : 'No active products found'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'অন্য নাম, SKU বা বারকোড দিয়ে চেষ্টা করুন।'
                : 'Try searching by another name, SKU, or barcode.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => {
              const unitSym = lang === 'bn' ? product.unit_symbol_bn : product.unit_symbol_en;
              const isOut = product.stock_qty_milli <= 0;
              const isLow =
                !isOut && product.stock_qty_milli <= product.low_stock_alert_milli;
              const displayName =
                lang === 'bn' ? product.name_bn : product.name_en || product.name_bn;
              const blocked = isOut && !allowNegativeStock && product.variants.length === 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => handleProductClick(product)}
                  disabled={blocked}
                  className={`group flex flex-col justify-between rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    blocked
                      ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60 dark:border-slate-800 dark:bg-slate-900/60'
                      : 'border-slate-200 bg-white hover:border-[#0A7B9C] hover:bg-sky-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-[#1FBBE8] dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {product.image_path ? (
                      <AssetImage
                        apiUrl={`/api/product-images/${encodeURIComponent(product.image_path)}`}
                        alt={displayName}
                        className="h-10 w-10 shrink-0 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                        fallback={
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                            <Package className="h-4 w-4" />
                          </div>
                        }
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                        <Package className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {displayName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {product.sku}
                        {product.variants.length > 0
                          ? ` · ${lang === 'bn' ? `${product.variants.length} ভ্যারিয়েন্ট` : `${product.variants.length} variants`}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
                      {formatMoneyPaisa(product.sale_price_paisa, numeralFormat)}
                    </span>
                    <span
                      className={`text-[11px] font-medium tabular-nums ${
                        isOut
                          ? 'text-red-600 dark:text-red-400'
                          : isLow
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatMilliQty(product.stock_qty_milli, numeralFormat)} {unitSym}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Variant Picker Dialog */}
      {variantModalProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setVariantModalProduct(null);
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? 'ভ্যারিয়েন্ট নির্বাচন করুন' : 'Select Variant'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn'
                    ? variantModalProduct.name_bn
                    : variantModalProduct.name_en || variantModalProduct.name_bn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVariantModalProduct(null)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
              {variantModalProduct.variants.map((variant) => {
                const price =
                  variant.sale_price_override_paisa ?? variantModalProduct.sale_price_paisa;
                const unitSym =
                  lang === 'bn'
                    ? variantModalProduct.unit_symbol_bn
                    : variantModalProduct.unit_symbol_en;
                const isOut = variant.stock_qty_milli <= 0;
                const blocked = isOut && !allowNegativeStock;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={blocked}
                    onClick={() => {
                      onAddToCart(variantModalProduct, variant);
                      setVariantModalProduct(null);
                      onQueryChange('');
                    }}
                    className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      blocked
                        ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-50 dark:border-slate-800 dark:bg-slate-950'
                        : 'border-slate-200 hover:border-[#0A7B9C] hover:bg-sky-50/40 dark:border-slate-800 dark:hover:border-[#1FBBE8] dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {variant.variant_name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {variant.sku} ·{' '}
                        <span className={isOut ? 'text-red-600 dark:text-red-400' : ''}>
                          {formatMilliQty(variant.stock_qty_milli, numeralFormat)} {unitSym}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-[#0A7B9C] dark:text-[#1FBBE8]">
                        {formatMoneyPaisa(price, numeralFormat)}
                      </span>
                      <Plus className="h-4 w-4 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
