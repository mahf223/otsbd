import React, { useCallback, useEffect, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Image as ImageIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { CsvImportModal } from '../../components/ui/CsvImportModal';
import { AssetImage } from '../../components/ui/AssetImage';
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
import { formatDateTime, formatMoneyPaisa, toLocalDigits } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import {
  formatMilliQty,
  inputQtyToMilli,
  inputTakaToPaisa,
  paisaToInputTaka,
  phase2Api,
} from '../../lib/phase2-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { CategoryRow, ProductDetail, ProductRow, UnitRow } from '../../types/phase2';

interface VariantDraft {
  variant_name: string;
  sku: string;
  barcode: string;
  purchase_price_bdt: string;
  sale_price_bdt: string;
  opening_stock: string;
}

export function ProductsModule({
  lang,
  numeralFormat,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [items, setItems] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Views: list | form | detail
  const [view, setView] = useState<'list' | 'form' | 'detail'>('list');
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [showCsv, setShowCsv] = useState(false);

  // Product Form state
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [brand, setBrand] = useState('');
  const [unitId, setUnitId] = useState<string>('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [wholesalePrice, setWholesalePrice] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [minStock, setMinStock] = useState('5');
  const [notes, setNotes] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [variantsDraft, setVariantsDraft] = useState<VariantDraft[]>([]);
  const [saving, setSaving] = useState(false);

  // Add Variant on Detail view
  const [newVarName, setNewVarName] = useState('');
  const [newVarSku, setNewVarSku] = useState('');
  const [newVarBarcode, setNewVarBarcode] = useState('');
  const [newVarPurchase, setNewVarPurchase] = useState('');
  const [newVarSale, setNewVarSale] = useState('');
  const [newVarStock, setNewVarStock] = useState('0');

  const loadMeta = useCallback(async () => {
    const [cats, uList] = await Promise.all([
      phase2Api.listCategories(),
      phase2Api.listUnits(),
    ]);
    setCategories(cats);
    setUnits(uList);
    if (!unitId && uList.length > 0) {
      setUnitId(String(uList[0].id));
    }
  }, [unitId]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await phase2Api.listProducts({
        q: search.trim() || undefined,
        category_id: catFilter ? Number(catFilter) : null,
        status: statusFilter,
        stock: stockFilter,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        limit: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'পণ্য তালিকা লোড করা যায়নি।'
            : 'Failed to load products.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, catFilter, statusFilter, stockFilter, sortBy, sortDir, page, lang]);

  useEffect(() => {
    loadMeta().catch(() => {});
  }, [loadMeta]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openAddForm = () => {
    setEditing(null);
    setNameBn('');
    setNameEn('');
    setSku('');
    setBarcode('');
    setCategoryId('');
    setBrand('');
    setUnitId(units.find((u) => u.is_active === 1)?.id?.toString() ?? '');
    setPurchasePrice('');
    setSalePrice('');
    setWholesalePrice('');
    setOpeningStock('0');
    setMinStock('5');
    setNotes('');
    setImageDataUrl(null);
    setRemoveImage(false);
    setVariantsDraft([]);
    setError(null);
    setView('form');
  };

  const openEditForm = (p: ProductRow) => {
    setEditing(p);
    setNameBn(p.name_bn);
    setNameEn(p.name_en);
    setSku(p.sku);
    setBarcode(p.barcode ?? '');
    setCategoryId(p.category_id ? String(p.category_id) : '');
    setBrand(p.brand);
    setUnitId(String(p.unit_id));
    setPurchasePrice(paisaToInputTaka(p.purchase_price_paisa));
    setSalePrice(paisaToInputTaka(p.sale_price_paisa));
    setWholesalePrice(paisaToInputTaka(p.wholesale_price_paisa));
    setOpeningStock(formatMilliQty(p.opening_stock_milli, 'en'));
    setMinStock(formatMilliQty(p.low_stock_alert_milli, 'en'));
    setNotes(p.notes);
    setImageDataUrl(null);
    setRemoveImage(false);
    setVariantsDraft([]);
    setError(null);
    setView('form');
  };

  const openDetail = async (id: number) => {
    setError(null);
    try {
      const data = await phase2Api.getProduct(id);
      setDetail(data);
      setView('detail');
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'পণ্যের বিস্তারিত লোড করা যায়নি।'
            : 'Failed to load product detail.'
      );
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError(lang === 'bn' ? 'শুধুমাত্র PNG, JPG বা WEBP ছবি নির্বাচন করুন।' : 'Choose a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError(lang === 'bn' ? 'ছবির আকার সর্বোচ্চ ২ MB হতে পারবে।' : 'Image must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setRemoveImage(false);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const pPaisa = inputTakaToPaisa(purchasePrice);
    const sPaisa = inputTakaToPaisa(salePrice);
    const wPaisa = inputTakaToPaisa(wholesalePrice);
    const openMilli = inputQtyToMilli(openingStock);
    const minMilli = inputQtyToMilli(minStock);

    if (!nameBn.trim()) {
      setError(lang === 'bn' ? 'পণ্যের নাম আবশ্যক।' : 'Product name is required.');
      return;
    }
    if (Number.isNaN(pPaisa) || pPaisa < 0 || Number.isNaN(sPaisa) || sPaisa < 0 || Number.isNaN(wPaisa) || wPaisa < 0) {
      setError(lang === 'bn' ? 'মূল্য ঋণাত্মক বা অবৈধ হতে পারবে না।' : 'Prices cannot be negative or invalid.');
      return;
    }
    if (Number.isNaN(openMilli) || openMilli < 0 || Number.isNaN(minMilli) || minMilli < 0) {
      setError(lang === 'bn' ? 'স্টক পরিমাণ ঋণাত্মক হতে পারবে না।' : 'Stock values cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const updated = await phase2Api.updateProduct(editing.id, {
          name_bn: nameBn.trim(),
          name_en: nameEn.trim(),
          sku: sku.trim(),
          barcode: barcode.trim() || null,
          category_id: categoryId ? Number(categoryId) : null,
          brand: brand.trim(),
          unit_id: Number(unitId),
          purchase_price_paisa: pPaisa,
          sale_price_paisa: sPaisa,
          wholesale_price_paisa: wPaisa,
          low_stock_alert_milli: minMilli,
          notes: notes.trim(),
          ...(imageDataUrl ? { image_data_url: imageDataUrl } : {}),
          ...(removeImage ? { remove_image: true } : {}),
        });
        setDetail(updated);
        setNotice(lang === 'bn' ? 'পণ্য সফলভাবে হালনাগাদ হয়েছে।' : 'Product updated successfully.');
      } else {
        const mappedVariants = variantsDraft
          .filter((v) => v.variant_name.trim())
          .map((v) => ({
            variant_name: v.variant_name.trim(),
            sku: v.sku.trim(),
            barcode: v.barcode.trim() || null,
            purchase_price_override_paisa: v.purchase_price_bdt.trim()
              ? inputTakaToPaisa(v.purchase_price_bdt)
              : null,
            sale_price_override_paisa: v.sale_price_bdt.trim()
              ? inputTakaToPaisa(v.sale_price_bdt)
              : null,
            opening_stock_milli: inputQtyToMilli(v.opening_stock) || 0,
          }));

        await phase2Api.createProduct({
          name_bn: nameBn.trim(),
          name_en: nameEn.trim(),
          sku: sku.trim(),
          barcode: barcode.trim() || null,
          category_id: categoryId ? Number(categoryId) : null,
          brand: brand.trim(),
          unit_id: Number(unitId),
          purchase_price_paisa: pPaisa,
          sale_price_paisa: sPaisa,
          wholesale_price_paisa: wPaisa,
          opening_stock_milli: openMilli,
          low_stock_alert_milli: minMilli,
          notes: notes.trim(),
          ...(imageDataUrl ? { image_data_url: imageDataUrl } : {}),
          variants: mappedVariants,
        });
        setNotice(lang === 'bn' ? 'নতুন পণ্য সফলভাবে যুক্ত হয়েছে।' : 'Product created successfully.');
      }
      await loadProducts();
      onDataChanged();
      setView('list');
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'পণ্য সংরক্ষণ করা যায়নি।'
            : 'Could not save product.'
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleProductStatus = async (p: ProductRow) => {
    try {
      await phase2Api.updateProduct(p.id, { is_active: p.is_active !== 1 });
      await loadProducts();
      onDataChanged();
      setNotice(
        lang === 'bn'
          ? 'পণ্যের অবস্থা পরিবর্তন করা হয়েছে।'
          : 'Product status updated.'
      );
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'অবস্থা পরিবর্তন ব্যর্থ হয়েছে।'
            : 'Failed to update status.'
      );
    }
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !newVarName.trim()) return;
    setError(null);
    try {
      const updated = await phase2Api.addVariant(detail.product.id, {
        variant_name: newVarName.trim(),
        sku: newVarSku.trim(),
        barcode: newVarBarcode.trim() || null,
        purchase_price_override_paisa: newVarPurchase.trim()
          ? inputTakaToPaisa(newVarPurchase)
          : null,
        sale_price_override_paisa: newVarSale.trim()
          ? inputTakaToPaisa(newVarSale)
          : null,
        opening_stock_milli: inputQtyToMilli(newVarStock) || 0,
      });
      setDetail(updated);
      setNewVarName('');
      setNewVarSku('');
      setNewVarBarcode('');
      setNewVarPurchase('');
      setNewVarSale('');
      setNewVarStock('0');
      await loadProducts();
      onDataChanged();
      setNotice(lang === 'bn' ? 'ভ্যারিয়েন্ট যুক্ত করা হয়েছে।' : 'Variant added.');
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'ভ্যারিয়েন্ট যুক্ত করা যায়নি।'
            : 'Failed to add variant.'
      );
    }
  };

  const toggleVariantActive = async (variantId: number, currentActive: number) => {
    try {
      const updated = await phase2Api.updateVariant(variantId, {
        is_active: currentActive !== 1,
      });
      setDetail(updated);
    } catch {
      setError(lang === 'bn' ? 'ভ্যারিয়েন্ট অবস্থা পরিবর্তন ব্যর্থ।' : 'Failed to toggle variant.');
    }
  };

  if (view === 'detail' && detail) {
    const p = detail.product;
    const isLow = p.stock_qty_milli <= p.low_stock_alert_milli;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SecondaryButton type="button" onClick={() => setView('list')}>
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'bn' ? 'পণ্য তালিকায় ফিরুন' : 'Back to Products'}</span>
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => openEditForm(p)}>
            <Pencil className="h-4 w-4" />
            <span>{lang === 'bn' ? 'পণ্য সম্পাদনা' : 'Edit Product'}</span>
          </PrimaryButton>
        </div>

        {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
        {notice && <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />}

        <SectionCard>
          <div className="flex flex-col gap-6 md:flex-row">
            <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              {p.image_path ? (
                <AssetImage
                  apiUrl={`/api/product-images/${encodeURIComponent(p.image_path)}`}
                  alt={p.name_bn}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  fallback={<ImageIcon className="h-8 w-8 text-slate-400" />}
                />
              ) : (
                <ImageIcon className="h-8 w-8 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'bn' ? p.name_bn : p.name_en || p.name_bn}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  SKU: <span className="font-mono">{p.sku}</span>
                  {p.barcode ? ` · Barcode: ${p.barcode}` : ''}
                  {p.category_name_bn ? ` · ${p.category_name_bn}` : ''}
                  {p.brand ? ` · ${p.brand}` : ''}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'ক্রয় মূল্য' : 'Purchase Price'}
                  </div>
                  <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoneyPaisa(p.purchase_price_paisa, numeralFormat)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'বিক্রয় মূল্য' : 'Selling Price'}
                  </div>
                  <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoneyPaisa(p.sale_price_paisa, numeralFormat)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'বর্তমান স্টক' : 'Current Stock'}
                  </div>
                  <div
                    className={`font-mono text-base font-semibold tabular-nums ${
                      isLow ? 'text-amber-700 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {formatMilliQty(p.stock_qty_milli, numeralFormat)}{' '}
                    {lang === 'bn' ? p.unit_symbol_bn : p.unit_symbol_en}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'সর্বনিম্ন স্টক সীমা' : 'Min Alert Level'}
                  </div>
                  <div className="font-mono text-base font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                    {formatMilliQty(p.low_stock_alert_milli, numeralFormat)}{' '}
                    {lang === 'bn' ? p.unit_symbol_bn : p.unit_symbol_en}
                  </div>
                </div>
              </div>
              {p.notes && (
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {p.notes}
                </p>
              )}
            </div>
          </div>
        </SectionCard>

        {/* Variants */}
        <SectionCard
          title={lang === 'bn' ? 'পণ্যের ভ্যারিয়েন্ট (সাইজ / রঙ / মডেল)' : 'Product Variants'}
          subtitle={
            lang === 'bn'
              ? 'প্রতিটি ভ্যারিয়েন্টের নিজস্ব SKU, বারকোড ও স্টক আলাদাভাবে হিসাব করা হয়।'
              : 'Each variant maintains unique SKU, barcode, price override, and traceable stock.'
          }
        >
          {detail.variants.length > 0 ? (
            <div className="mb-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'Variant'}</th>
                    <th className="pb-2 pr-4">SKU / Barcode</th>
                    <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'বিক্রয় মূল্য' : 'Sale Price'}</th>
                    <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'স্টক' : 'Stock'}</th>
                    <th className="pb-2 text-right">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {detail.variants.map((v) => (
                    <tr key={v.id} className="h-11">
                      <td className="pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {v.variant_name}
                      </td>
                      <td className="pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                        {v.sku}
                        {v.barcode ? ` · ${v.barcode}` : ''}
                      </td>
                      <td className="pr-4 text-right font-mono text-xs tabular-nums">
                        {formatMoneyPaisa(
                          v.sale_price_override_paisa ?? p.sale_price_paisa,
                          numeralFormat
                        )}
                      </td>
                      <td className="pr-4 text-right font-mono text-xs tabular-nums">
                        {formatMilliQty(v.stock_qty_milli, numeralFormat)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => toggleVariantActive(v.id, v.is_active)}
                          className={`text-xs font-medium hover:underline cursor-pointer ${
                            v.is_active === 1
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {v.is_active === 1
                            ? lang === 'bn'
                              ? 'সক্রিয়'
                              : 'Active'
                            : lang === 'bn'
                              ? 'নিষ্ক্রিয়'
                              : 'Inactive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'এই পণ্যে কোনো ভ্যারিয়েন্ট নেই। প্রয়োজনে নিচ থেকে নতুন ভ্যারিয়েন্ট যোগ করুন।'
                : 'No variants added. You can optionally add variants below.'}
            </p>
          )}

          <form
            onSubmit={handleAddVariant}
            className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-6 dark:border-slate-800 dark:bg-slate-950"
          >
            <input
              type="text"
              required
              value={newVarName}
              onChange={(e) => setNewVarName(e.target.value)}
              placeholder={lang === 'bn' ? 'নাম (যেমন: L - নীল)' : 'Variant name'}
              className={`${inputBaseClass} text-xs sm:col-span-2`}
            />
            <input
              type="text"
              value={newVarSku}
              onChange={(e) => setNewVarSku(e.target.value)}
              placeholder="SKU (optional)"
              className={`${inputBaseClass} font-mono text-xs`}
            />
            <input
              type="text"
              value={newVarSale}
              onChange={(e) => setNewVarSale(e.target.value)}
              placeholder={lang === 'bn' ? 'মূল্য (ঐচ্ছিক)' : 'Sale override'}
              className={`${inputBaseClass} text-xs tabular-nums`}
            />
            <input
              type="text"
              value={newVarStock}
              onChange={(e) => setNewVarStock(e.target.value)}
              placeholder={lang === 'bn' ? 'প্রারম্ভিক স্টক' : 'Opening qty'}
              className={`${inputBaseClass} text-xs tabular-nums`}
            />
            <PrimaryButton type="submit" className="text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'যোগ করুন' : 'Add'}</span>
            </PrimaryButton>
          </form>
        </SectionCard>

        {/* Traceable Stock Ledger */}
        <SectionCard
          title={lang === 'bn' ? 'স্টক মুভমেন্ট লেজার' : 'Traceable Stock Movement Ledger'}
          subtitle={
            lang === 'bn'
              ? 'প্রারম্ভিক স্টকসহ প্রতিটি পরিবর্তন অপরিবর্তনীয়ভাবে সংরক্ষিত হয়।'
              : 'Every stock change including opening stock is recorded immutably.'
          }
        >
          {detail.stock_movements.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'কোনো স্টক মুভমেন্ট রেকর্ড নেই।' : 'No stock movement entries yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'সময়' : 'Time'}</th>
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'বিবরণ' : 'Note'}</th>
                    <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'পরিবর্তন' : 'Delta'}</th>
                    <th className="pb-2 text-right">{lang === 'bn' ? 'ব্যালেন্স' : 'Balance'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {detail.stock_movements.map((sm) => (
                    <tr key={sm.id} className="h-10">
                      <td className="whitespace-nowrap pr-4 font-mono text-slate-500 tabular-nums">
                        {formatDateTime(sm.created_at, lang, numeralFormat)}
                      </td>
                      <td className="pr-4 font-mono font-medium text-slate-700 dark:text-slate-300">
                        {sm.movement_type}
                      </td>
                      <td className="pr-4 text-slate-600 dark:text-slate-400">
                        {sm.note}
                        {sm.variant_name ? ` (${sm.variant_name})` : ''}
                      </td>
                      <td className="pr-4 text-right font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                        +{formatMilliQty(sm.quantity_delta_milli, numeralFormat)}
                      </td>
                      <td className="text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMilliQty(sm.balance_after_milli, numeralFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  if (view === 'form') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <SecondaryButton type="button" onClick={() => setView('list')}>
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'bn' ? 'ফিরে যান' : 'Back'}</span>
          </SecondaryButton>
        </div>

        {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

        <SectionCard
          title={
            editing
              ? lang === 'bn'
                ? 'পণ্য সম্পাদনা করুন'
                : 'Edit Product'
              : lang === 'bn'
                ? 'নতুন পণ্য যোগ করুন'
                : 'Add New Product'
          }
          subtitle={
            lang === 'bn'
              ? 'সব মূল্য স্বয়ংক্রিয়ভাবে পূর্ণসংখ্যা পয়সায় (৳) সংরক্ষিত হবে।'
              : 'All prices are stored strictly as integer paisa (1 BDT = 100 paisa).'
          }
        >
          <form onSubmit={handleSaveProduct} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField label={lang === 'bn' ? 'পণ্যের নাম (বাংলা)' : 'Product Name (Bengali)'} required>
                <input
                  type="text"
                  required
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: মিনিকেট চাল ৫ কেজি' : 'Product name'}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'পণ্যের নাম (ইংরেজি, ঐচ্ছিক)' : 'Product Name (English)'}>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="Miniket Rice 5kg"
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'ব্র্যান্ড (ঐচ্ছিক)' : 'Brand (Optional)'}>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: প্রাণ / তীর / আড়ং' : 'Brand name'}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField
                label="SKU"
                hint={lang === 'bn' ? 'ফাঁকা রাখলে স্বয়ংক্রিয় তৈরি হবে' : 'Auto-generated if empty'}
              >
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="PRD-1001"
                  className={`${inputBaseClass} font-mono`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'বারকোড (ঐচ্ছিক)' : 'Barcode (Optional)'}>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="8941100000001"
                  className={`${inputBaseClass} font-mono`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'ক্যাটাগরি নির্বাচন করুন' : 'No category'}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parent_name_bn ? `${c.parent_name_bn} / ` : ''}
                      {lang === 'bn' ? c.name_bn : c.name_en || c.name_bn}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'পরিমাপক একক' : 'Unit'} required>
                <select
                  required
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className={inputBaseClass}
                >
                  {units
                    .filter((u) => u.is_active === 1 || String(u.id) === unitId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {lang === 'bn' ? `${u.name_bn} (${u.symbol_bn})` : `${u.name_en} (${u.symbol_en})`}
                      </option>
                    ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'ক্রয় মূল্য (৳)' : 'Purchase Price (৳)'} required>
                <input
                  type="text"
                  required
                  inputMode="decimal"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="0.00"
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'বিক্রয় মূল্য (৳)' : 'Selling Price (৳)'} required>
                <input
                  type="text"
                  required
                  inputMode="decimal"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="0.00"
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'পাইকারি মূল্য (৳, ঐচ্ছিক)' : 'Wholesale Price (৳)'}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={wholesalePrice}
                  onChange={(e) => setWholesalePrice(e.target.value)}
                  placeholder="0.00"
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
              </FormField>
              {!editing && (
                <FormField
                  label={lang === 'bn' ? 'প্রারম্ভিক স্টক' : 'Opening Stock'}
                  hint={
                    lang === 'bn'
                      ? 'স্টক লেজারে OPENING এন্ট্রি হিসেবে সংরক্ষিত হবে।'
                      : 'Recorded as a traceable OPENING entry in stock ledger.'
                  }
                >
                  <input
                    type="text"
                    inputMode="decimal"
                    value={openingStock}
                    onChange={(e) => setOpeningStock(e.target.value)}
                    disabled={variantsDraft.length > 0}
                    className={`${inputBaseClass} font-mono tabular-nums`}
                  />
                </FormField>
              )}
              <FormField label={lang === 'bn' ? 'সর্বনিম্ন স্টক সতর্কতা সীমা' : 'Min Stock Alert Level'}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
              </FormField>
            </div>

            {/* Local Image Upload */}
            <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                {imageDataUrl ? (
                  <img src={imageDataUrl} alt="Preview" className="h-full w-full object-cover" />
                ) : editing?.image_path && !removeImage ? (
                  <AssetImage
                    apiUrl={`/api/product-images/${encodeURIComponent(editing.image_path)}`}
                    alt={editing.name_bn}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                    fallback={<ImageIcon className="h-5 w-5 text-slate-400" />}
                  />
                ) : (
                  <ImageIcon className="h-5 w-5 text-slate-400" />
                )}
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn'
                    ? 'পণ্যের ছবি (ঐচ্ছিক, স্থানীয়ভাবে সংরক্ষিত · সর্বোচ্চ ২ MB)'
                    : 'Product Image (Optional, stored locally · max 2 MB)'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'ছবি নির্বাচন করুন' : 'Choose Image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                  </label>
                  {(imageDataUrl || (editing?.image_path && !removeImage)) && (
                    <button
                      type="button"
                      onClick={() => {
                        setImageDataUrl(null);
                        setRemoveImage(true);
                      }}
                      className="text-xs font-medium text-red-600 hover:underline cursor-pointer dark:text-red-400"
                    >
                      {lang === 'bn' ? 'ছবি সরান' : 'Remove'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <FormField label={lang === 'bn' ? 'বিবরণ / নোট' : 'Description / Notes'}>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputBaseClass}
              />
            </FormField>

            {/* Optional Variant Builder (on Create) */}
            {!editing && (
              <div className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'bn' ? 'ঐচ্ছিক ভ্যারিয়েন্ট (সাইজ / রঙ / মডেল)' : 'Optional Variants'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? 'ভ্যারিয়েন্ট যোগ করলে মোট প্রারম্ভিক স্টক স্বয়ংক্রিয়ভাবে ভ্যারিয়েন্টগুলো থেকে হিসাব হবে।'
                        : 'Leave empty for standard products without variants.'}
                    </div>
                  </div>
                  <SecondaryButton
                    type="button"
                    className="px-3 py-1.5 text-xs"
                    onClick={() =>
                      setVariantsDraft((prev) => [
                        ...prev,
                        {
                          variant_name: '',
                          sku: '',
                          barcode: '',
                          purchase_price_bdt: '',
                          sale_price_bdt: '',
                          opening_stock: '0',
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{lang === 'bn' ? 'ভ্যারিয়েন্ট যোগ করুন' : 'Add Variant'}</span>
                  </SecondaryButton>
                </div>

                {variantsDraft.map((v, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-6">
                    <input
                      type="text"
                      value={v.variant_name}
                      onChange={(e) =>
                        setVariantsDraft((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, variant_name: e.target.value } : row))
                        )
                      }
                      placeholder={lang === 'bn' ? 'নাম (যেমন: XL - কালো)' : 'Name'}
                      className={`${inputBaseClass} text-xs sm:col-span-2`}
                    />
                    <input
                      type="text"
                      value={v.sku}
                      onChange={(e) =>
                        setVariantsDraft((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, sku: e.target.value } : row))
                        )
                      }
                      placeholder="SKU"
                      className={`${inputBaseClass} font-mono text-xs`}
                    />
                    <input
                      type="text"
                      value={v.sale_price_bdt}
                      onChange={(e) =>
                        setVariantsDraft((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, sale_price_bdt: e.target.value } : row))
                        )
                      }
                      placeholder={lang === 'bn' ? 'বিক্রয় মূল্য' : 'Sale override'}
                      className={`${inputBaseClass} text-xs tabular-nums`}
                    />
                    <input
                      type="text"
                      value={v.opening_stock}
                      onChange={(e) =>
                        setVariantsDraft((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, opening_stock: e.target.value } : row))
                        )
                      }
                      placeholder={lang === 'bn' ? 'স্টক' : 'Qty'}
                      className={`${inputBaseClass} text-xs tabular-nums`}
                    />
                    <button
                      type="button"
                      onClick={() => setVariantsDraft((prev) => prev.filter((_, idx) => idx !== i))}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <SecondaryButton type="button" onClick={() => setView('list')}>
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : editing
                    ? lang === 'bn'
                      ? 'পরিবর্তন সংরক্ষণ করুন'
                      : 'Save Changes'
                    : lang === 'bn'
                      ? 'পণ্য সংরক্ষণ করুন'
                      : 'Create Product'}
              </PrimaryButton>
            </div>
          </form>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />}

      <SectionCard
        title={lang === 'bn' ? 'পণ্য ব্যবস্থাপনা' : 'Product Catalog'}
        subtitle={
          lang === 'bn'
            ? `মোট ${toLocalDigits(total, numeralFormat)} টি পণ্য নিবন্ধিত · SKU, বারকোড ও ভ্যারিয়েন্ট সমর্থিত`
            : `${total} products registered · Supports SKU, barcode, variants, and local images`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void downloadWithAuth('/api/csv/products/export', 'ots_products.csv')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'CSV এক্সপোর্ট' : 'Export CSV'}</span>
            </button>
            <SecondaryButton type="button" onClick={() => setShowCsv(true)} className="px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'CSV ইমপোর্ট' : 'Import CSV'}</span>
            </SecondaryButton>
            <PrimaryButton type="button" onClick={openAddForm} className="px-3.5 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন পণ্য' : 'Add Product'}</span>
            </PrimaryButton>
          </div>
        }
      >
        {/* Filter Toolbar */}
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={
                lang === 'bn'
                  ? 'নাম, SKU, বারকোড বা ব্র্যান্ড দিয়ে খুঁজুন...'
                  : 'Search name, SKU, barcode, or brand...'
              }
              className={`${inputBaseClass} pl-9 text-xs`}
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            className={`${inputBaseClass} text-xs`}
          >
            <option value="">{lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'bn' ? c.name_bn : c.name_en || c.name_bn}
              </option>
            ))}
          </select>
          <select
            value={stockFilter}
            onChange={(e) => {
              setStockFilter(e.target.value as 'all' | 'low' | 'out');
              setPage(1);
            }}
            className={`${inputBaseClass} text-xs`}
          >
            <option value="all">{lang === 'bn' ? 'সব স্টক অবস্থা' : 'All Stock Levels'}</option>
            <option value="low">{lang === 'bn' ? 'লো-স্টক সতর্কতা' : 'Low Stock'}</option>
            <option value="out">{lang === 'bn' ? 'স্টক শূন্য' : 'Out of Stock'}</option>
          </select>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
                setPage(1);
              }}
              className={`${inputBaseClass} text-xs`}
            >
              <option value="all">{lang === 'bn' ? 'সব অবস্থা' : 'All Status'}</option>
              <option value="active">{lang === 'bn' ? 'সক্রিয়' : 'Active'}</option>
              <option value="inactive">{lang === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}</option>
            </select>
            <select
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(':');
                setSortBy(col);
                setSortDir(dir === 'asc' ? 'asc' : 'desc');
              }}
              className={`${inputBaseClass} text-xs`}
            >
              <option value="created_at:desc">{lang === 'bn' ? 'নতুন প্রথম' : 'Newest'}</option>
              <option value="name:asc">{lang === 'bn' ? 'নাম (A-Z)' : 'Name (A-Z)'}</option>
              <option value="sale_price:desc">{lang === 'bn' ? 'বেশি মূল্য' : 'Highest Price'}</option>
              <option value="stock:asc">{lang === 'bn' ? 'কম স্টক' : 'Lowest Stock'}</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : items.length === 0 ? (
          <EmptyState
            title={lang === 'bn' ? 'কোনো পণ্য পাওয়া যায়নি' : 'No products found'}
            description={
              lang === 'bn'
                ? 'আপনার দোকানের প্রথম পণ্য যুক্ত করুন অথবা CSV ফাইল থেকে একসাথে ইমপোর্ট করুন।'
                : 'Add your first product manually or import products from a UTF-8 CSV file.'
            }
            action={
              <PrimaryButton type="button" onClick={openAddForm}>
                <Plus className="h-4 w-4" />
                <span>{lang === 'bn' ? 'প্রথম পণ্য যোগ করুন' : 'Add First Product'}</span>
              </PrimaryButton>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'পণ্য' : 'Product'}</th>
                    <th className="pb-2.5 pr-4">SKU / Barcode</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'ক্রয়' : 'Cost'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'বিক্রয়' : 'Sale'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'স্টক' : 'Stock'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="pb-2.5 text-right">{lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((p) => {
                    const isOut = p.stock_qty_milli <= 0;
                    const isLow = !isOut && p.stock_qty_milli <= p.low_stock_alert_milli;
                    return (
                      <tr
                        key={p.id}
                        className="h-14 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="pr-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                              {p.image_path ? (
                                <AssetImage
                                  apiUrl={`/api/product-images/${encodeURIComponent(p.image_path)}`}
                                  alt={p.name_bn}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                  fallback={<ImageIcon className="h-4 w-4 text-slate-400" />}
                                />
                              ) : (
                                <ImageIcon className="h-4 w-4 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openDetail(p.id)}
                                className="truncate text-left font-medium text-slate-900 hover:text-[#0A7B9C] dark:text-slate-100 dark:hover:text-[#1FBBE8] cursor-pointer"
                              >
                                {lang === 'bn' ? p.name_bn : p.name_en || p.name_bn}
                              </button>
                              <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                                {p.brand || (lang === 'bn' ? 'সাধারণ' : 'General')}
                                {p.variant_count && p.variant_count > 0
                                  ? ` · ${toLocalDigits(p.variant_count, numeralFormat)} ${lang === 'bn' ? 'ভ্যারিয়েন্ট' : 'variants'}`
                                  : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap pr-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                          <div>{p.sku}</div>
                          {p.barcode && <div className="text-[11px] text-slate-400">{p.barcode}</div>}
                        </td>
                        <td className="pr-4 text-xs text-slate-600 dark:text-slate-400">
                          {p.category_name_bn
                            ? lang === 'bn'
                              ? p.category_name_bn
                              : p.category_name_en || p.category_name_bn
                            : '—'}
                        </td>
                        <td className="whitespace-nowrap pr-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatMoneyPaisa(p.purchase_price_paisa, numeralFormat)}
                        </td>
                        <td className="whitespace-nowrap pr-4 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatMoneyPaisa(p.sale_price_paisa, numeralFormat)}
                        </td>
                        <td className="whitespace-nowrap pr-4 text-right font-mono text-xs tabular-nums">
                          <span
                            className={
                              isOut
                                ? 'font-semibold text-red-700 dark:text-red-400'
                                : isLow
                                  ? 'font-semibold text-amber-700 dark:text-amber-400'
                                  : 'text-slate-800 dark:text-slate-200'
                            }
                          >
                            {formatMilliQty(p.stock_qty_milli, numeralFormat)}{' '}
                            {lang === 'bn' ? p.unit_symbol_bn : p.unit_symbol_en}
                          </span>
                          {(isOut || isLow) && (
                            <div className="text-[10px] font-medium text-amber-700 dark:text-amber-400">
                              {isOut
                                ? lang === 'bn'
                                  ? 'স্টক শেষ'
                                  : 'Out'
                                : lang === 'bn'
                                  ? 'লো-স্টক'
                                  : 'Low'}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap pr-4 text-xs">
                          <button
                            type="button"
                            onClick={() => toggleProductStatus(p)}
                            className={`font-medium hover:underline cursor-pointer ${
                              p.is_active === 1
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {p.is_active === 1
                              ? lang === 'bn'
                                ? 'সক্রিয়'
                                : 'Active'
                              : lang === 'bn'
                                ? 'নিষ্ক্রিয়'
                                : 'Inactive'}
                          </button>
                        </td>
                        <td className="whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openDetail(p.id)}
                              title={lang === 'bn' ? 'বিস্তারিত' : 'View Details'}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditForm(p)}
                              title={lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>
                  {lang === 'bn'
                    ? `পৃষ্ঠা ${toLocalDigits(page, numeralFormat)} / ${toLocalDigits(totalPages, numeralFormat)}`
                    : `Page ${page} of ${totalPages}`}
                </span>
                <div className="flex items-center gap-2">
                  <SecondaryButton
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((x) => Math.max(1, x - 1))}
                    className="px-2.5 py-1 text-xs"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </SecondaryButton>
                  <SecondaryButton
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((x) => Math.min(totalPages, x + 1))}
                    className="px-2.5 py-1 text-xs"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </SecondaryButton>
                </div>
              </div>
            )}
          </>
        )}
      </SectionCard>

      <CsvImportModal
        open={showCsv}
        entity="products"
        sampleHeader="name_bn,name_en,sku,barcode,category,brand,unit,purchase_price_bdt,sale_price_bdt,wholesale_price_bdt,stock_qty,min_stock_level"
        lang={lang}
        numeralFormat={numeralFormat}
        onClose={() => setShowCsv(false)}
        onImported={(res) => {
          setNotice(
            lang === 'bn'
              ? `${toLocalDigits(res.imported_count, numeralFormat)}টি পণ্য ইমপোর্ট হয়েছে (${toLocalDigits(res.skipped_duplicates, numeralFormat)}টি ডুপ্লিকেট বাদ)।`
              : `Imported ${res.imported_count} products (${res.skipped_duplicates} duplicates skipped).`
          );
          loadProducts();
          loadMeta();
          onDataChanged();
        }}
      />
    </div>
  );
}
