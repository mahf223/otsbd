import React, { useEffect, useState } from 'react';
import { Search, User, UserPlus, X } from 'lucide-react';
import { ClientApiError } from '../../lib/api';
import { phase2Api } from '../../lib/phase2-api';
import {
  AlertBanner,
  FormField,
  inputBaseClass,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/Primitives';
import type { Language } from '../../types/app';
import type { CustomerRow, CustomerType } from '../../types/phase2';

export interface SelectedPosCustomer {
  id: number;
  name: string;
  phone: string;
}

interface PosCustomerSelectorProps {
  lang: Language;
  selectedCustomer: SelectedPosCustomer | null;
  onSelectCustomer: (customer: SelectedPosCustomer | null) => void;
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
}

export function PosCustomerSelector({
  lang,
  selectedCustomer,
  onSelectCustomer,
  pickerOpen,
  onPickerOpenChange,
}: PosCustomerSelectorProps) {
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Quick create state
  const [createMode, setCreateMode] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('RETAIL');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dupWarning, setDupWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await phase2Api.listCustomers({ q: search, status: 'active', limit: 25 });
        if (active) setCustomers(res.items);
      } catch {
        // Keep previous list on transient error
      } finally {
        if (active) setLoading(false);
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pickerOpen, search]);

  const handleQuickCreate = async (allowDuplicatePhone: boolean) => {
    if (!name.trim()) {
      setError(lang === 'bn' ? 'ক্রেতার নাম আবশ্যক।' : 'Customer name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    setDupWarning(null);
    try {
      const res = await phase2Api.createCustomer({
        name: name.trim(),
        phone: phone.trim(),
        email: '',
        address: address.trim(),
        customer_type: customerType,
        opening_balance_paisa: 0,
        credit_limit_paisa: 0,
        notes: '',
        allow_duplicate_phone: allowDuplicatePhone,
      });
      onSelectCustomer({
        id: res.customer.id,
        name: res.customer.name,
        phone: res.customer.phone,
      });
      setName('');
      setPhone('');
      setAddress('');
      setCreateMode(false);
      onPickerOpenChange(false);
    } catch (err) {
      if (err instanceof ClientApiError && err.payload.code === 'DUPLICATE_PHONE_WARNING') {
        setDupWarning(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else if (err instanceof ClientApiError) {
        setError(lang === 'bn' ? err.payload.message_bn : err.payload.message_en);
      } else {
        setError(lang === 'bn' ? 'ক্রেতা সংরক্ষণ করা যায়নি।' : 'Could not save customer.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-2.5">
          <User className="h-4 w-4 shrink-0 text-[#0A7B9C] dark:text-[#1FBBE8]" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
              {selectedCustomer
                ? selectedCustomer.name
                : lang === 'bn'
                  ? 'নগদ ক্রেতা (Walk-in)'
                  : 'Walk-in Customer'}
            </p>
            {selectedCustomer?.phone && (
              <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {selectedCustomer.phone}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {selectedCustomer && (
            <button
              type="button"
              onClick={() => onSelectCustomer(null)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              title={lang === 'bn' ? 'নগদ ক্রেতায় ফিরুন' : 'Reset to walk-in'}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <SecondaryButton
            type="button"
            onClick={() => {
              setCreateMode(false);
              setError(null);
              setDupWarning(null);
              onPickerOpenChange(true);
            }}
            className="px-2.5 py-1.5 text-xs"
          >
            {lang === 'bn' ? 'ক্রেতা' : 'Customer'} <span className="font-mono text-[10px] opacity-70">F4</span>
          </SecondaryButton>
        </div>
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {createMode
                  ? lang === 'bn'
                    ? 'নতুন ক্রেতা যোগ করুন'
                    : 'Quick Add Customer'
                  : lang === 'bn'
                    ? 'ক্রেতা নির্বাচন করুন'
                    : 'Select Customer'}
              </h3>
              <button
                type="button"
                onClick={() => onPickerOpenChange(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createMode ? (
              <div className="mt-4 space-y-3">
                {error && <AlertBanner variant="error" message={error} />}
                {dupWarning && (
                  <AlertBanner
                    variant="info"
                    title={lang === 'bn' ? 'একই ফোন নম্বর পাওয়া গেছে' : 'Duplicate Phone Warning'}
                    message={dupWarning}
                  />
                )}
                <FormField label={lang === 'bn' ? 'ক্রেতার নাম' : 'Customer Name'} required>
                  <input
                    type="text"
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputBaseClass}
                  />
                </FormField>
                <FormField label={lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone Number'}>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className={`${inputBaseClass} font-mono`}
                    placeholder="01XXXXXXXXX"
                  />
                </FormField>
                <FormField label={lang === 'bn' ? 'ধরণ' : 'Customer Type'}>
                  <select
                    value={customerType}
                    onChange={(e) => setCustomerType(e.target.value as CustomerType)}
                    className={inputBaseClass}
                  >
                    <option value="RETAIL">{lang === 'bn' ? 'খুচরা' : 'Retail'}</option>
                    <option value="WHOLESALE">{lang === 'bn' ? 'পাইকারি' : 'Wholesale'}</option>
                    <option value="REGULAR">{lang === 'bn' ? 'নিয়মিত' : 'Regular'}</option>
                  </select>
                </FormField>
                <FormField label={lang === 'bn' ? 'ঠিকানা' : 'Address'}>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={inputBaseClass}
                  />
                </FormField>

                <div className="flex justify-end gap-2 pt-2">
                  <SecondaryButton type="button" onClick={() => setCreateMode(false)}>
                    {lang === 'bn' ? 'ফিরে যান' : 'Back'}
                  </SecondaryButton>
                  {dupWarning ? (
                    <PrimaryButton
                      type="button"
                      disabled={saving}
                      onClick={() => handleQuickCreate(true)}
                    >
                      {lang === 'bn' ? 'তবুও সংরক্ষণ করুন' : 'Save Anyway'}
                    </PrimaryButton>
                  ) : (
                    <PrimaryButton
                      type="button"
                      disabled={saving}
                      onClick={() => handleQuickCreate(false)}
                    >
                      {lang === 'bn' ? 'সংরক্ষণ ও নির্বাচন' : 'Save & Select'}
                    </PrimaryButton>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={lang === 'bn' ? 'নাম বা ফোন দিয়ে খুঁজুন...' : 'Search name or phone...'}
                      className={`${inputBaseClass} pl-9`}
                    />
                  </div>
                  <SecondaryButton type="button" onClick={() => setCreateMode(true)} className="px-3">
                    <UserPlus className="h-4 w-4" />
                  </SecondaryButton>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectCustomer(null);
                    onPickerOpenChange(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'নগদ ক্রেতা (Walk-in)' : 'Walk-in Customer'}</span>
                  <span className="text-xs text-slate-400">
                    {lang === 'bn' ? 'ডিফল্ট' : 'Default'}
                  </span>
                </button>

                <div className="max-h-60 space-y-1.5 overflow-y-auto">
                  {loading ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      {lang === 'bn' ? 'খোঁজা হচ্ছে...' : 'Loading...'}
                    </p>
                  ) : customers.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      {lang === 'bn' ? 'কোনো ক্রেতা পাওয়া যায়নি।' : 'No customers found.'}
                    </p>
                  ) : (
                    customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectCustomer({ id: c.id, name: c.name, phone: c.phone });
                          onPickerOpenChange(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-[#0A7B9C] hover:bg-sky-50/40 dark:border-slate-800 dark:hover:border-[#1FBBE8] dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {c.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {c.phone || c.code}
                          </p>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {c.customer_type}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
