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
import { inputTakaToPaisa, paisaToInputTaka, phase2Api } from '../../lib/phase2-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { CustomerProfileData, CustomerRow, CustomerType } from '../../types/phase2';

const CUSTOMER_TYPE_LABELS: Record<CustomerType, { bn: string; en: string }> = {
  REGULAR: { bn: 'নিয়মিত ক্রেতা', en: 'Regular' },
  WHOLESALE: { bn: 'পাইকারি ক্রেতা', en: 'Wholesale' },
  RETAIL: { bn: 'খুচরা ক্রেতা', en: 'Retail' },
  OTHER: { bn: 'অন্যান্য', en: 'Other' },
};

export function CustomersModule({
  lang,
  numeralFormat,
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  onDataChanged: () => void;
}) {
  const [items, setItems] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [view, setView] = useState<'list' | 'form' | 'profile'>('list');
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [showCsv, setShowCsv] = useState(false);

  // Form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('REGULAR');
  const [openingBal, setOpeningBal] = useState('0');
  const [creditLimit, setCreditLimit] = useState('0');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [dupWarningMsg, setDupWarningMsg] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await phase2Api.listCustomers({
        q: search.trim() || undefined,
        customer_type: typeFilter || undefined,
        status: statusFilter,
        page,
        limit: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch {
      setError(lang === 'bn' ? 'ক্রেতা তালিকা লোড করা যায়নি।' : 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter, page, lang]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setCustomerType('REGULAR');
    setOpeningBal('0');
    setCreditLimit('0');
    setNotes('');
    setError(null);
    setView('form');
  };

  const openEdit = (c: CustomerRow) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email);
    setAddress(c.address);
    setCustomerType(c.customer_type);
    setOpeningBal(paisaToInputTaka(c.opening_balance_paisa));
    setCreditLimit(paisaToInputTaka(c.credit_limit_paisa));
    setNotes(c.notes);
    setError(null);
    setView('form');
  };

  const openProfile = async (id: number) => {
    try {
      const data = await phase2Api.getCustomer(id);
      setProfile(data);
      setView('profile');
    } catch {
      setError(lang === 'bn' ? 'ক্রেতার প্রোফাইল লোড ব্যর্থ।' : 'Failed to load customer profile.');
    }
  };

  const submitCustomer = async (allowDuplicatePhone: boolean) => {
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        const updated = await phase2Api.updateCustomer(editing.id, {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          customer_type: customerType,
          credit_limit_paisa: inputTakaToPaisa(creditLimit) || 0,
          notes: notes.trim(),
        });
        setProfile(updated);
        setNotice(lang === 'bn' ? 'ক্রেতার তথ্য হালনাগাদ হয়েছে।' : 'Customer updated.');
      } else {
        await phase2Api.createCustomer({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          address: address.trim(),
          customer_type: customerType,
          opening_balance_paisa: inputTakaToPaisa(openingBal) || 0,
          credit_limit_paisa: inputTakaToPaisa(creditLimit) || 0,
          notes: notes.trim(),
          allow_duplicate_phone: allowDuplicatePhone,
        });
        setNotice(lang === 'bn' ? 'নতুন ক্রেতা যুক্ত হয়েছে।' : 'Customer created.');
      }
      setDupWarningMsg(null);
      await loadCustomers();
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
              : 'Failed to save customer.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  if (view === 'profile' && profile) {
    const c = profile.customer;
    const s = profile.summary;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SecondaryButton type="button" onClick={() => setView('list')}>
            <ArrowLeft className="h-4 w-4" />
            <span>{lang === 'bn' ? 'ক্রেতা তালিকায় ফিরুন' : 'Back to Customers'}</span>
          </SecondaryButton>
          <PrimaryButton type="button" onClick={() => openEdit(c)}>
            <Pencil className="h-4 w-4" />
            <span>{lang === 'bn' ? 'তথ্য সম্পাদনা' : 'Edit Customer'}</span>
          </PrimaryButton>
        </div>

        <SectionCard
          title={c.name}
          subtitle={`${c.code} · ${CUSTOMER_TYPE_LABELS[c.customer_type][lang]}${c.phone ? ` · ${c.phone}` : ''}`}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              [lang === 'bn' ? 'প্রারম্ভিক জের' : 'Opening Balance', s.opening_balance_paisa],
              [lang === 'bn' ? 'মোট ক্রয়' : 'Total Purchases', s.total_purchases_paisa],
              [lang === 'bn' ? 'মোট পেমেন্ট' : 'Total Payments', s.total_payments_paisa],
              [lang === 'bn' ? 'লেনদেন বাকি' : 'Transaction Due', s.transaction_due_paisa],
              [lang === 'bn' ? 'সর্বমোট বকেয়া' : 'Total Outstanding', s.total_outstanding_paisa],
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
              <strong>{lang === 'bn' ? 'ঠিকানা:' : 'Address:'}</strong> {c.address || '—'}
            </div>
            <div>
              <strong>{lang === 'bn' ? 'ইমেইল:' : 'Email:'}</strong> {c.email || '—'}
            </div>
            <div>
              <strong>{lang === 'bn' ? 'নোট:' : 'Notes:'}</strong> {c.notes || '—'}
            </div>
          </div>
        </SectionCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title={lang === 'bn' ? 'ক্রয়ের ইতিহাস (SQLite)' : 'Purchase History'}>
            {profile.purchases.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'কোনো বিক্রয় চালান নেই' : 'No invoices yet'}
                description={
                  lang === 'bn'
                    ? 'পর্ব ৩-এ বিক্রয় ও POS চালু হলে প্রকৃত চালান এখানে দেখা যাবে।'
                    : 'Real sales invoices will appear here once Phase 3 POS & Invoices are active.'
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {profile.purchases.map((pu) => (
                  <li key={pu.id} className="flex items-center justify-between py-2.5">
                    <span className="font-mono font-medium">{pu.invoice_no}</span>
                    <span className="font-mono tabular-nums">
                      {formatMoneyPaisa(pu.total_paisa, numeralFormat)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard title={lang === 'bn' ? 'পেমেন্ট ইতিহাস' : 'Payment History'}>
            {profile.payments.length === 0 ? (
              <EmptyState
                title={lang === 'bn' ? 'কোনো পেমেন্ট রেকর্ড নেই' : 'No payments recorded'}
                description={
                  lang === 'bn'
                    ? 'প্রারম্ভিক জের ও প্রকৃত পেমেন্ট আলাদাভাবে হিসাব করা হয়।'
                    : 'Opening balances are tracked separately from posted payment transactions.'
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
                ? 'ক্রেতার তথ্য সম্পাদনা'
                : 'Edit Customer'
              : lang === 'bn'
                ? 'নতুন ক্রেতা যোগ করুন'
                : 'Add New Customer'
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitCustomer(false);
            }}
            className="space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={lang === 'bn' ? 'ক্রেতার নাম' : 'Customer Name'} required>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
              <FormField label={lang === 'bn' ? 'ক্রেতার ধরন' : 'Customer Type'}>
                <select
                  value={customerType}
                  onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                  className={inputBaseClass}
                >
                  {(['REGULAR', 'WHOLESALE', 'RETAIL', 'OTHER'] as const).map((t) => (
                    <option key={t} value={t}>
                      {CUSTOMER_TYPE_LABELS[t][lang]}
                    </option>
                  ))}
                </select>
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
                <FormField
                  label={lang === 'bn' ? 'প্রারম্ভিক বকেয়া (৳)' : 'Opening Balance (৳)'}
                  hint={
                    lang === 'bn'
                      ? 'লেনদেন ব্যালেন্স থেকে আলাদাভাবে সংরক্ষিত হয়।'
                      : 'Tracked distinctly from future invoice dues.'
                  }
                >
                  <input
                    type="text"
                    inputMode="decimal"
                    value={openingBal}
                    onChange={(e) => setOpeningBal(e.target.value)}
                    className={`${inputBaseClass} font-mono tabular-nums`}
                  />
                </FormField>
              )}
              <FormField label={lang === 'bn' ? 'ক্রেডিট সীমা (৳)' : 'Credit Limit (৳)'}>
                <input
                  type="text"
                  inputMode="decimal"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(e.target.value)}
                  className={`${inputBaseClass} font-mono tabular-nums`}
                />
              </FormField>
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
                    : 'Save Customer'}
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
          onConfirm={() => submitCustomer(true)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />}

      <SectionCard
        title={lang === 'bn' ? 'ক্রেতা তালিকা (CRM)' : 'Customers (CRM)'}
        subtitle={
          lang === 'bn'
            ? `মোট ${toLocalDigits(total, numeralFormat)} জন ক্রেতা নিবন্ধিত`
            : `${total} customers registered`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void downloadWithAuth('/api/csv/customers/export', 'ots_customers.csv')}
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
              <span>{lang === 'bn' ? 'নতুন ক্রেতা' : 'Add Customer'}</span>
            </PrimaryButton>
          </div>
        }
      >
        <div className="mb-5 grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={lang === 'bn' ? 'নাম, ফোন বা কোড দিয়ে খুঁজুন...' : 'Search name, phone, or code...'}
              className={`${inputBaseClass} pl-9 text-xs`}
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className={`${inputBaseClass} text-xs`}
          >
            <option value="">{lang === 'bn' ? 'সব ধরন' : 'All Types'}</option>
            {(['REGULAR', 'WHOLESALE', 'RETAIL', 'OTHER'] as const).map((t) => (
              <option key={t} value={t}>
                {CUSTOMER_TYPE_LABELS[t][lang]}
              </option>
            ))}
          </select>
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
            title={lang === 'bn' ? 'কোনো ক্রেতা নেই' : 'No customers found'}
            description={
              lang === 'bn'
                ? 'ক্রেতা যোগ করে বাকি, পেমেন্ট ও ক্রয় ইতিহাস সংরক্ষণ শুরু করুন।'
                : 'Add customers to track contact details, opening balances, and purchase history.'
            }
            action={
              <PrimaryButton type="button" onClick={openAdd}>
                <Plus className="h-4 w-4" />
                <span>{lang === 'bn' ? 'প্রথম ক্রেতা যোগ করুন' : 'Add First Customer'}</span>
              </PrimaryButton>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ক্রেতা' : 'Customer'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ফোন' : 'Phone'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'ধরন' : 'Type'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'মোট ক্রয়' : 'Purchases'}</th>
                    <th className="pb-2.5 pr-4 text-right">{lang === 'bn' ? 'মোট বকেয়া' : 'Outstanding'}</th>
                    <th className="pb-2.5 pr-4">{lang === 'bn' ? 'অবস্থা' : 'Status'}</th>
                    <th className="pb-2.5 text-right">{lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((c) => {
                    const totalDue = c.opening_balance_paisa + (c.transaction_due_paisa ?? 0);
                    return (
                      <tr key={c.id} className="h-12 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="pr-4">
                          <button
                            type="button"
                            onClick={() => openProfile(c.id)}
                            className="font-medium text-slate-900 hover:text-[#0A7B9C] dark:text-slate-100 dark:hover:text-[#1FBBE8] cursor-pointer"
                          >
                            {c.name}
                          </button>
                          <div className="font-mono text-[11px] text-slate-400">{c.code}</div>
                        </td>
                        <td className="pr-4 font-mono text-xs text-slate-600 tabular-nums dark:text-slate-400">
                          {c.phone || '—'}
                        </td>
                        <td className="pr-4 text-xs text-slate-600 dark:text-slate-400">
                          {CUSTOMER_TYPE_LABELS[c.customer_type][lang]}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs tabular-nums">
                          {formatMoneyPaisa(c.total_purchases_paisa ?? 0, numeralFormat)}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatMoneyPaisa(totalDue, numeralFormat)}
                        </td>
                        <td className="pr-4 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              await phase2Api.updateCustomer(c.id, { is_active: c.is_active !== 1 });
                              loadCustomers();
                              onDataChanged();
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
                            onClick={() => openProfile(c.id)}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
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
        entity="customers"
        sampleHeader="name,phone,email,address,customer_type,opening_balance_bdt,notes"
        lang={lang}
        numeralFormat={numeralFormat}
        onClose={() => setShowCsv(false)}
        onImported={(res) => {
          setNotice(
            lang === 'bn'
              ? `${toLocalDigits(res.imported_count, numeralFormat)}জন ক্রেতা ইমপোর্ট হয়েছে।`
              : `Imported ${res.imported_count} customers.`
          );
          loadCustomers();
          onDataChanged();
        }}
      />
    </div>
  );
}
