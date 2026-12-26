import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
import { formatInteger } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { phase2Api } from '../../lib/phase2-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { CategoryRow, UnitRow } from '../../types/phase2';

export function CategoriesUnitsModule({
  lang,
  numeralFormat,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [tab, setTab] = useState<'categories' | 'units'>('categories');
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Category form state
  const [editingCat, setEditingCat] = useState<CategoryRow | null>(null);
  const [catNameBn, setCatNameBn] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catParentId, setCatParentId] = useState<string>('');
  const [catDesc, setCatDesc] = useState('');

  // Reassign & Delete dialog state
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [reassignId, setReassignId] = useState<string>('');

  // Unit form state
  const [editingUnit, setEditingUnit] = useState<UnitRow | null>(null);
  const [unitNameBn, setUnitNameBn] = useState('');
  const [unitNameEn, setUnitNameEn] = useState('');
  const [unitSymBn, setUnitSymBn] = useState('');
  const [unitSymEn, setUnitSymEn] = useState('');
  const [unitFraction, setUnitFraction] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cList, uList] = await Promise.all([
        phase2Api.listCategories(search),
        phase2Api.listUnits(),
      ]);
      setCategories(cList);
      setUnits(uList);
    } catch {
      setError(lang === 'bn' ? 'তথ্য লোড করা যায়নি।' : 'Failed to load categories and units.');
    } finally {
      setLoading(false);
    }
  }, [search, lang]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetCatForm = () => {
    setEditingCat(null);
    setCatNameBn('');
    setCatNameEn('');
    setCatParentId('');
    setCatDesc('');
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      if (editingCat) {
        await phase2Api.updateCategory(editingCat.id, {
          name_bn: catNameBn.trim(),
          name_en: catNameEn.trim(),
          parent_id: catParentId ? Number(catParentId) : null,
          description: catDesc.trim(),
        });
        setNotice(lang === 'bn' ? 'ক্যাটাগরি হালনাগাদ হয়েছে।' : 'Category updated.');
      } else {
        await phase2Api.createCategory({
          name_bn: catNameBn.trim(),
          name_en: catNameEn.trim(),
          parent_id: catParentId ? Number(catParentId) : null,
          description: catDesc.trim(),
        });
        setNotice(lang === 'bn' ? 'নতুন ক্যাটাগরি যুক্ত হয়েছে।' : 'Category created.');
      }
      resetCatForm();
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'ক্যাটাগরি সংরক্ষণ ব্যর্থ হয়েছে।'
            : 'Failed to save category.'
      );
    }
  };

  const handleConfirmDeleteCat = async () => {
    if (!deleteTarget) return;
    setError(null);
    try {
      await phase2Api.deleteCategory(
        deleteTarget.id,
        deleteTarget.product_count > 0 && reassignId ? Number(reassignId) : null
      );
      setDeleteTarget(null);
      setReassignId('');
      setNotice(lang === 'bn' ? 'ক্যাটাগরি মুছে ফেলা হয়েছে।' : 'Category deleted.');
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'ক্যাটাগরি মুছে ফেলা যায়নি।'
            : 'Could not delete category.'
      );
    }
  };

  const resetUnitForm = () => {
    setEditingUnit(null);
    setUnitNameBn('');
    setUnitNameEn('');
    setUnitSymBn('');
    setUnitSymEn('');
    setUnitFraction(false);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      if (editingUnit) {
        await phase2Api.updateUnit(editingUnit.id, {
          name_bn: unitNameBn.trim(),
          name_en: unitNameEn.trim(),
          symbol_bn: unitSymBn.trim(),
          symbol_en: unitSymEn.trim(),
          allow_fraction: unitFraction,
        });
        setNotice(lang === 'bn' ? 'একক হালনাগাদ হয়েছে।' : 'Unit updated.');
      } else {
        await phase2Api.createUnit({
          name_bn: unitNameBn.trim(),
          name_en: unitNameEn.trim(),
          symbol_bn: unitSymBn.trim(),
          symbol_en: unitSymEn.trim(),
          allow_fraction: unitFraction,
        });
        setNotice(lang === 'bn' ? 'নতুন একক যুক্ত হয়েছে।' : 'Unit created.');
      }
      resetUnitForm();
      await loadData();
      onDataChanged();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'একক সংরক্ষণ ব্যর্থ হয়েছে।'
            : 'Failed to save unit.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="inline-flex gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { id: 'categories', bn: 'ক্যাটাগরি ব্যবস্থাপনা', en: 'Categories' },
            { id: 'units', bn: 'পরিমাপক একক', en: 'Units' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setError(null);
              setNotice(null);
            }}
            className={`rounded-md px-4 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {lang === 'bn' ? t.bn : t.en}
          </button>
        ))}
      </div>

      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />}

      {tab === 'categories' ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <SectionCard
            title={
              editingCat
                ? lang === 'bn'
                  ? 'ক্যাটাগরি সম্পাদনা'
                  : 'Edit Category'
                : lang === 'bn'
                  ? 'নতুন ক্যাটাগরি'
                  : 'Add Category'
            }
          >
            <form onSubmit={handleSaveCategory} className="space-y-4">
              <FormField label={lang === 'bn' ? 'নাম (বাংলা)' : 'Name (Bengali)'} required>
                <input
                  type="text"
                  required
                  value={catNameBn}
                  onChange={(e) => setCatNameBn(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: খাদ্যসামগ্রী' : 'Category name'}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'নাম (ইংরেজি, ঐচ্ছিক)' : 'Name (English)'}>
                <input
                  type="text"
                  value={catNameEn}
                  onChange={(e) => setCatNameEn(e.target.value)}
                  placeholder="Groceries"
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'মূল ক্যাটাগরি (ঐচ্ছিক)' : 'Parent Category'}>
                <select
                  value={catParentId}
                  onChange={(e) => setCatParentId(e.target.value)}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'মূল (Parent নেই)' : 'Top-level category'}</option>
                  {categories
                    .filter((c) => c.id !== editingCat?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'bn' ? c.name_bn : c.name_en || c.name_bn}
                      </option>
                    ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'বিবরণ' : 'Description'}>
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <div className="flex justify-end gap-2">
                {editingCat && (
                  <SecondaryButton type="button" onClick={resetCatForm}>
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </SecondaryButton>
                )}
                <PrimaryButton type="submit">
                  <Plus className="h-4 w-4" />
                  <span>
                    {editingCat
                      ? lang === 'bn'
                        ? 'হালনাগাদ'
                        : 'Update'
                      : lang === 'bn'
                        ? 'যুক্ত করুন'
                        : 'Add Category'}
                  </span>
                </PrimaryButton>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            className="lg:col-span-2"
            title={lang === 'bn' ? 'ক্যাটাগরি তালিকা' : 'Category List'}
            action={
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'খুঁজুন...' : 'Search...'}
                  className={`${inputBaseClass} py-1.5 pl-8 text-xs`}
                />
              </div>
            }
          >
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : categories.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'কোনো ক্যাটাগরি নেই' : 'No categories yet'}
                description={
                  lang === 'bn'
                    ? 'পণ্য সাজাতে বাম পাশের ফর্ম থেকে প্রথম ক্যাটাগরি যোগ করুন।'
                    : 'Create your first category using the form on the left.'
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'মূল ক্যাটাগরি' : 'Parent'}</th>
                      <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'পণ্য' : 'Products'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                      <th className="pb-2 text-right">{lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {categories.map((c) => (
                      <tr key={c.id} className="h-11">
                        <td className="pr-4 font-medium text-slate-900 dark:text-slate-100">
                          {c.parent_id ? <span className="mr-1.5 text-slate-400">└</span> : null}
                          {lang === 'bn' ? c.name_bn : c.name_en || c.name_bn}
                        </td>
                        <td className="pr-4 text-xs text-slate-500 dark:text-slate-400">
                          {c.parent_name_bn
                            ? lang === 'bn'
                              ? c.parent_name_bn
                              : c.parent_name_en || c.parent_name_bn
                            : '—'}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                          {formatInteger(c.product_count, numeralFormat)}
                        </td>
                        <td className="pr-4 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              await phase2Api.updateCategory(c.id, { is_active: c.is_active !== 1 });
                              loadData();
                            }}
                            className={`font-medium hover:underline cursor-pointer ${
                              c.is_active === 1
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {c.is_active === 1
                              ? lang === 'bn'
                                ? 'সক্রিয়'
                                : 'Active'
                              : lang === 'bn'
                                ? 'নিষ্ক্রিয়'
                                : 'Inactive'}
                          </button>
                        </td>
                        <td className="whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(c);
                              setCatNameBn(c.name_bn);
                              setCatNameEn(c.name_en);
                              setCatParentId(c.parent_id ? String(c.parent_id) : '');
                              setCatDesc(c.description);
                            }}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(c);
                              setReassignId('');
                            }}
                            className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <SectionCard
            title={
              editingUnit
                ? lang === 'bn'
                  ? 'একক সম্পাদনা'
                  : 'Edit Unit'
                : lang === 'bn'
                  ? 'নতুন একক যোগ করুন'
                  : 'Add Custom Unit'
            }
          >
            <form onSubmit={handleSaveUnit} className="space-y-4">
              <FormField label={lang === 'bn' ? 'এককের নাম (বাংলা)' : 'Unit Name (Bengali)'} required>
                <input
                  type="text"
                  required
                  value={unitNameBn}
                  onChange={(e) => setUnitNameBn(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: কার্টন' : 'e.g., কার্টন'}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'এককের নাম (ইংরেজি)' : 'Unit Name (English)'} required>
                <input
                  type="text"
                  required
                  value={unitNameEn}
                  onChange={(e) => setUnitNameEn(e.target.value)}
                  placeholder="Carton"
                  className={inputBaseClass}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label={lang === 'bn' ? 'সংক্ষিপ্ত রূপ (বাংলা)' : 'Symbol (BN)'} required>
                  <input
                    type="text"
                    required
                    value={unitSymBn}
                    onChange={(e) => setUnitSymBn(e.target.value)}
                    placeholder="কার্টন"
                    className={inputBaseClass}
                  />
                </FormField>
                <FormField label={lang === 'bn' ? 'সংক্ষিপ্ত রূপ (EN)' : 'Symbol (EN)'} required>
                  <input
                    type="text"
                    required
                    value={unitSymEn}
                    onChange={(e) => setUnitSymEn(e.target.value)}
                    placeholder="ctn"
                    className={inputBaseClass}
                  />
                </FormField>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unitFraction}
                  onChange={(e) => setUnitFraction(e.target.checked)}
                />
                <span>
                  {lang === 'bn'
                    ? 'ভগ্নাংশ পরিমাণ অনুমোদন করুন (যেমন: ১.৫ কেজি)'
                    : 'Allow fractional quantities (e.g., 1.5 kg)'}
                </span>
              </label>
              <div className="flex justify-end gap-2">
                {editingUnit && (
                  <SecondaryButton type="button" onClick={resetUnitForm}>
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </SecondaryButton>
                )}
                <PrimaryButton type="submit">
                  <Plus className="h-4 w-4" />
                  <span>
                    {editingUnit
                      ? lang === 'bn'
                        ? 'হালনাগাদ'
                        : 'Update'
                      : lang === 'bn'
                        ? 'যুক্ত করুন'
                        : 'Add Unit'}
                  </span>
                </PrimaryButton>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            className="lg:col-span-2"
            title={lang === 'bn' ? 'পরিমাপক এককের তালিকা' : 'Available Measurement Units'}
            subtitle={
              lang === 'bn'
                ? 'ভিন্ন এককের মধ্যে স্বয়ংক্রিয় ও অঘোষিত রূপান্তর কখনো করা হয় না।'
                : 'Incompatible units are never silently converted.'
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'একক' : 'Unit'}</th>
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'সংক্ষিপ্ত রূপ' : 'Symbol'}</th>
                    <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'পণ্য সংখ্যা' : 'Products'}</th>
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="pb-2 text-right">{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {units.map((u) => (
                    <tr key={u.id} className="h-11">
                      <td className="pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {u.name_bn} <span className="text-xs text-slate-500">({u.name_en})</span>
                      </td>
                      <td className="pr-4 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {u.symbol_bn} / {u.symbol_en}
                      </td>
                      <td className="pr-4 text-right font-mono text-xs tabular-nums">
                        {formatInteger(u.product_count, numeralFormat)}
                      </td>
                      <td className="pr-4 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            await phase2Api.updateUnit(u.id, { is_active: u.is_active !== 1 });
                            loadData();
                          }}
                          className={`font-medium hover:underline cursor-pointer ${
                            u.is_active === 1
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {u.is_active === 1
                            ? lang === 'bn'
                              ? 'সক্রিয়'
                              : 'Active'
                            : lang === 'bn'
                              ? 'নিষ্ক্রিয়'
                              : 'Inactive'}
                        </button>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUnit(u);
                            setUnitNameBn(u.name_bn);
                            setUnitNameEn(u.name_en);
                            setUnitSymBn(u.symbol_bn);
                            setUnitSymEn(u.symbol_en);
                            setUnitFraction(u.allow_fraction === 1);
                          }}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {/* Safe Category Delete / Reassignment Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'bn' ? 'ক্যাটাগরি মুছে ফেলার নিশ্চিতকরণ' : 'Delete Category'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {deleteTarget.product_count > 0
                ? lang === 'bn'
                  ? `"${deleteTarget.name_bn}" ক্যাটাগরিতে ${formatInteger(deleteTarget.product_count, numeralFormat)}টি পণ্য আছে। মুছে ফেলার আগে সেগুলো অন্য ক্যাটাগরিতে স্থানান্তর করুন।`
                  : `"${deleteTarget.name_bn}" contains ${deleteTarget.product_count} products. Select another category to reassign them before deleting.`
                : lang === 'bn'
                  ? `আপনি কি নিশ্চিতভাবে "${deleteTarget.name_bn}" ক্যাটাগরিটি মুছে ফেলতে চান?`
                  : `Are you sure you want to delete "${deleteTarget.name_bn}"?`}
            </p>
            {deleteTarget.product_count > 0 && (
              <select
                value={reassignId}
                onChange={(e) => setReassignId(e.target.value)}
                className={inputBaseClass}
              >
                <option value="">
                  {lang === 'bn' ? 'স্থানান্তরের ক্যাটাগরি নির্বাচন করুন...' : 'Select target category...'}
                </option>
                {categories
                  .filter((c) => c.id !== deleteTarget.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.name_bn : c.name_en || c.name_bn}
                    </option>
                  ))}
              </select>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" onClick={() => setDeleteTarget(null)}>
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={deleteTarget.product_count > 0 && !reassignId}
                onClick={handleConfirmDeleteCat}
              >
                {lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
