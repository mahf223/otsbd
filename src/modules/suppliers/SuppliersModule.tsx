import React, { useCallback, useEffect, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { CsvImportModal } from '../../components/ui/CsvImportModal';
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
import { formatDateTime, formatMoneyPaisa, toLocalDigits } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { inputTakaToPaisa, phase2Api } from '../../lib/phase2-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { SupplierProfileData, SupplierRow } from '../../types/phase2';

export function SuppliersModule({
  lang,
  numeralFormat,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [items, setItems] = useState<SupplierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [view, setView] = useState<'list' | 'form' | 'profile'>('list');
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [profile, setProfile] = useState<SupplierProfileData | null>(null);
  const [showCsv, setShowCsv] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [openingBal, setOpeningBal] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [dupWarningMsg, setDupWarningMsg] = useState<string | null>(null);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await phase2Api.listSuppliers({
        q: search.trim() || undefined,
        status: statusFilter,
        page,
        limit: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch {
      setError(lang === 'bn' ? 'সরবরাহকারী তালিকা লোড করা যায়নি।' : 'Failed to load suppliers.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, lang]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const openAdd = () => {
    setEditing(null);
    setCompanyName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setOpeningBal('0');
    setNotes('');
    setError(null);
    setView('form');
  };

  const openEdit = (s: SupplierRow) => {
    setEditing(s);
    setCompanyName(s.company_name);
    setContactPerson(s.contact_person);
    setPhone(s.phone);
    setEmail(s.email);
    setAddress(s.address);
    setNotes(s.notes);
    setError(null);
    setView('form');
  };

  const openProfile = async (id: number) => {
    try {
      const data = await phase2Api.getSupplier(id);
      setProfile(data);
      setView('profile');
    } catch {
      setError(lang === 'bn' ? 'প্রোফাইল লোড ব্যর্থ।' : 'Failed to load supplier profile.');
    }
  };

  const submitSupplier = async (allowDuplicatePhone: boolean) => {
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        const updated = await phase2Api.updateSupplier(editing.id, {
          company_name: companyName.trim(),
          contact_person: contactPerson.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          notes: notes.trim(),
        });
        setProfile(updated);
        setNotice(lang === 'bn' ? 'সরবরাহকারীর তথ্য হালনাগাদ হয়েছে।' : 'Supplier updated.');
      } else {
        await phase2Api.createSupplier({
          company_name: companyName.trim(),
          contact_person: contactPerson.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          opening_balance_paisa: inputTakaToPaisa(openingBal) || 0,
          notes: notes.trim(),
          allow_duplicate_phone: allowDuplicatePhone,
        });
        setNotice(lang === 'bn' ? 'নতুন সরবরাহকারী যুক্ত হয়েছে।' : 'Supplier created.');
      }
      setDupWarningMsg(null);
      await loadSuppliers();
      onDataChanged();
      setView('list');
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'DUPLICATE_PHONE_WARNING') {
        setDupWarningMsg(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(
          err instanceof ClientApiError
            ? lang === 'bn'
              ? err.payload.message_bn
              : err.payload.message_en
            : lang === 'bn'
              ? 'সংরক্ষণ ব্যর্থ হয়েছে।'
              : 'Failed to save supplier.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  if (view === 'profile' && profile) {
    const sp = profile.supplier;
    const sum = profile.summary;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SecondaryButton type="button" onClick={() => setView('list')}>
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'bn' ? 'সরবরাহকারী তালিকায় ফিরুন' : 'Back to Suppliers'}</span>
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => openEdit(sp)}>
            <Pencil className="h-4 w-4" />
            <span>{lang === 'bn' ? 'তথ্য সম্পাদনা' : 'Edit Supplier'}</span>
          </PrimaryButton>
        </div>

        <SectionCard
          title={sp.company_name}
          subtitle={`${sp.code}${sp.contact_person ? ` · ${sp.contact_person}` : ''}${sp.phone ? ` · ${sp.phone}` : ''}`}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              [lang === 'bn' ? 'প্রারম্ভিক দেনা' : 'Opening Balance', sum.opening_balance_paisa],
              [lang === 'bn' ? 'মোট ক্রয়' : 'Total Purchases', sum.total_purchases_paisa],
              [lang === 'bn' ? 'মোট পরিশোধ' : 'Total Payments', sum.total_payments_paisa],
              [lang === 'bn' ? 'লেনদেন বাকি' : 'Transaction Payable', sum.transaction_payable_paisa],
              [lang === 'bn' ? 'সর্বমোট প্রদেয়' : 'Total Payable', sum.total_payable_paisa],
            ].map(([label, val]) => (
              <div
                key={label as string}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
                <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoneyPaisa(Number(val), numeralFormat)}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-3 text-xs text-slate-600 sm:grid-cols-3 dark:text-slate-400">
            <div>
              <strong>{lang === 'bn' ? 'ঠিকানা:' : 'Address:'}</strong> {sp.address || '—'}
            </div>
            <div>
              <strong>{lang === 'bn' ? 'ইমেইল:' : 'Email:'}</strong> {sp.email || '—'}
            </div>
            <div>
              <strong>{lang === 'bn' ? 'নোট:' : 'Notes:'}</strong> {sp.notes || '—'}
            </div>
          </div>
        </SectionCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title={lang === 'bn' ? 'ক্রয় ইতিহাস' : 'Purchase History'}>
            {profile.purchases.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'কোনো ক্রয় চালান নেই' : 'No purchase orders yet'}
                description={
                  lang === 'bn'
                    ? 'পর্ব ৩-এ ক্রয় ব্যবস্থাপনা চালু হলে প্রকৃত ক্রয় চালান এখানে দেখা যাবে।'
                    : 'Real purchase records will appear here once Phase 3 is implemented.'
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {profile.purchases.map((pu) => (
                  <li key={pu.id} className="flex items-center justify-between py-2.5">
                    <span className="font-mono font-medium">{pu.purchase_no}</span>
                    <span className="font-mono tabular-nums">
                      {formatMoneyPaisa(pu.total_paisa, numeralFormat)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title={lang === 'bn' ? 'পরিশোধের ইতিহাস' : 'Payment History'}>
            {profile.payments.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'কোনো পরিশোধ রেকর্ড নেই' : 'No payments recorded'}
                description={
                  lang === 'bn'
                    ? 'প্রকৃত পরিশোধ রেকর্ড ডাটাবেসে যুক্ত হলে এখানে প্রদর্শিত হবে।'
                    : 'Posted supplier payments will appear here.'
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {profile.payments.map((pm) => (
                  <li key={pm.id} className="flex items-center justify-between py-2.5">
                    <span>
                      {pm.payment_no} · {pm.method}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatMoneyPaisa(pm.amount_paisa, numeralFormat)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <SectionCard title={lang === 'bn' ? 'অ্যাকাউন্ট কার্যক্রম' : 'Account Activity'}>
          <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
            {profile.activity.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-slate-800 dark:text-slate-200">
                  {lang === 'bn' ? a.summary_bn : a.summary_en}
                </span>
                <span className="shrink-0 font-mono text-slate-500 tabular-nums">
                  {formatDateTime(a.created_at, lang, numeralFormat)}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    );
  }

  if (view === 'form') {
    return (
      <div className="space-y-6">
        <SecondaryButton type="button" onClick={() => setView('list')}>
          <ArrowLeft className="h-4 w-4" />
          <span>{lang === 'bn' ? 'ফিরে যান' : 'Back'}</span>
        </SecondaryButton>

        {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

        <SectionCard
          title={
            editing
              ? lang === 'bn'
                ? 'সরবরাহকারী সম্পাদনা'
                : 'Edit Supplier'
              : lang === 'bn'
                ? 'নতুন সরবরাহকারী যোগ করুন'
                : 'Add New Supplier'
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSupplier(false);
            }}
            className="space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={lang === 'bn' ? 'প্রতিষ্ঠান / সরবরাহকারীর নাম' : 'Supplier Name'} required>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'যোগাযোগকারী ব্যক্তি' : 'Contact Person'}>
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className={`${inputBaseClass} tabular-nums`}
                />
              </FormField>
              <FormField label={lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email'}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputBaseClass}
                />
              </FormField>
              {!editing && (
                <FormField label={lang === 'bn' ? 'প্রারম্ভিক প্রদেয় জের (৳)' : 'Opening Balance (৳)'}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={openingBal}
                    onChange={(e) => setOpeningBal(e.target.value)}
                    className={`${inputBaseClass} font-mono tabular-nums`}
                  />
                </FormField>
              )}
            </div>
            <FormField label={lang === 'bn' ? 'ঠিকানা' : 'Address'}>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputBaseClass}
              />
            </FormField>
            <FormField label={lang === 'bn' ? 'নোট' : 'Notes'}>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputBaseClass}
              />
            </FormField>
            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <SecondaryButton type="button" onClick={() => setView('list')}>
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                    ? 'সংরক্ষণ করুন'
                    : 'Save Supplier'}
              </PrimaryButton>
            </div>
          </form>
        </SectionCard>

        <ConfirmDialog
          open={Boolean(dupWarningMsg)}
          title={lang === 'bn' ? 'ডুপ্লিকেট মোবাইল নম্বর সতর্কতা' : 'Duplicate Phone Warning'}
          description={dupWarningMsg ?? ''}
          confirmLabel={lang === 'bn' ? 'তবুও তৈরি করুন' : 'Create Anyway'}
          cancelLabel={lang === 'bn' ? 'বাতিল' : 'Cancel'}
          busy={saving}
          onCancel={() => setDupWarningMsg(null)}
          onConfirm={() => submitSupplier(true)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />}

      <SectionCard
        title={lang === 'bn' ? 'সরবরাহকারী তালিকা' : 'Suppliers'}
        subtitle={
          lang === 'bn'
            ? `মোট ${toLocalDigits(total, numeralFormat)} জন সরবরাহকারী নিবন্ধিত`
            : `${total} suppliers registered`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void downloadWithAuth('/api/csv/suppliers/export', 'ots_suppliers.csv')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'CSV এক্সপোর্ট' : 'Export CSV'}</span>
            </button>
            <SecondaryButton type="button" onClick={() => setShowCsv(true)} className="px-3 py-1.5 text-xs">
              <Upload className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'CSV ইমপোর্ট' : 'Import CSV'}</span>
            </SecondaryButton>
            <PrimaryButton type="button" onClick={openAdd} className="px-3.5 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'নতুন সরবরাহকারী' : 'Add Supplier'}</span>
            </PrimaryButton>
          </div>
        }
      >
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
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
                  ? 'প্রতিষ্ঠান, ব্যক্তি বা ফোন দিয়ে খুঁজুন...'
                  : 'Search company, contact person, or phone...'
              }
              className={`${inputBaseClass} pl-9 text-xs`}
            />
          </div>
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
        </div>

        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            title={lang === 'bn' ? 'কোনো সরবরাহকারী নেই' : 'No suppliers found'}
            description={
              lang === 'bn'
                ? 'সরবরাহকারী যোগ করে ক্রয় ও প্রদেয় বাকি হিসাব পরিচালনা করুন।'
                : 'Add suppliers to track purchases and payable balances.'
            }
            action={
              <PrimaryButton type="button" onClick={openAdd}>
                <Plus className="h-4 w-4" />
                <span>{lang === 'bn' ? 'প্রথম সরবরাহকারী যোগ করুন' : 'Add First Supplier'}</span>
              </PrimaryButton>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'সরবরাহকারী' : 'Supplier'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'যোগাযোগকারী' : 'Contact'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ফোন' : 'Phone'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'মোট ক্রয়' : 'Purchases'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'মোট প্রদেয়' : 'Payable'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="pb-2.5 text-right">{lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((sp) => {
                    const payable = sp.opening_balance_paisa + (sp.transaction_payable_paisa ?? 0);
                    return (
                      <tr key={sp.id} className="h-12 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="pr-4">
                          <button
                            type="button"
                            onClick={() => openProfile(sp.id)}
                            className="font-medium text-slate-900 hover:text-[#0A7B9C] dark:text-slate-100 dark:hover:text-[#1FBBE8] cursor-pointer"
                          >
                            {sp.company_name}
                          </button>
                          <div className="font-mono text-[11px] text-slate-400">{sp.code}</div>
                        </td>
                        <td className="pr-4 text-xs text-slate-600 dark:text-slate-400">
                          {sp.contact_person || '—'}
                        </td>
                        <td className="pr-4 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {sp.phone || '—'}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs tabular-nums">
                          {formatMoneyPaisa(sp.total_purchases_paisa ?? 0, numeralFormat)}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatMoneyPaisa(payable, numeralFormat)}
                        </td>
                        <td className="pr-4 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              await phase2Api.updateSupplier(sp.id, { is_active: sp.is_active !== 1 });
                              loadSuppliers();
                              onDataChanged();
                            }}
                            className={`font-medium hover:underline cursor-pointer ${
                              sp.is_active === 1
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {sp.is_active === 1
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
                            onClick={() => openProfile(sp.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(sp)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800">
                <span>
                  {lang === 'bn'
                    ? `পৃষ্ঠা ${toLocalDigits(page, numeralFormat)} / ${toLocalDigits(totalPages, numeralFormat)}`
                    : `Page ${page} of ${totalPages}`}
                </span>
                <div className="flex gap-2">
                  <SecondaryButton type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 text-xs">
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </SecondaryButton>
                  <SecondaryButton type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 text-xs">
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
        entity="suppliers"
        sampleHeader="company_name,contact_person,phone,email,address,opening_balance_bdt,notes"
        lang={lang}
        numeralFormat={numeralFormat}
        onClose={() => setShowCsv(false)}
        onImported={(res) => {
          setNotice(
            lang === 'bn'
              ? `${toLocalDigits(res.imported_count, numeralFormat)}জন সরবরাহকারী ইমপোর্ট হয়েছে।`
              : `Imported ${res.imported_count} suppliers.`
          );
          loadSuppliers();
          onDataChanged();
        }}
      />
    </div>
  );
}
