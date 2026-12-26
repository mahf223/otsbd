import React, { useCallback, useEffect, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import { ArrowRightLeft, Download, Printer, RefreshCw, RotateCcw } from 'lucide-react';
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
import { inputTakaToPaisa } from '../../lib/phase2-api';
import { PAYMENT_METHOD_LABELS, labelOf } from '../../lib/phase3-api';
import { phase4Api } from '../../lib/phase4-api';
import type { Language, NumeralFormat } from '../../types/app';
import type { PaymentMethod } from '../../types/phase3';
import type {
  CashAccount,
  CashbookCategory,
  CashbookEntry,
  CashBookLedgerEntry,
  ProfitSummary,
} from '../../types/phase4';

type TabId = 'cashbook' | 'income' | 'expense' | 'customer_due' | 'supplier_due' | 'profit';

export function AccountsModule({
  lang,
  numeralFormat: nf,
  initialTab = 'cashbook',
  onDataChanged,
}: {
  lang: Language;
  numeralFormat: NumeralFormat;
  initialTab?: TabId;
  onDataChanged: () => void;
}) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [ledger, setLedger] = useState<CashBookLedgerEntry[]>([]);
  const [categories, setCategories] = useState<CashbookCategory[]>([]);
  const [entries, setEntries] = useState<CashbookEntry[]>([]);
  const [entryTotals, setEntryTotals] = useState({ total_income_paisa: 0, total_expense_paisa: 0 });
  const [custDues, setCustDues] = useState<{ customers: Array<{ id: number; code: string; name: string; phone: string; current_balance_paisa: number; unpaid_invoice_count: number }>; total_due_paisa: number }>({ customers: [], total_due_paisa: 0 });
  const [supDues, setSupDues] = useState<{ suppliers: Array<{ id: number; code: string; company_name: string; phone: string; current_balance_paisa: number; unpaid_purchase_count: number }>; total_due_paisa: number }>({ suppliers: [], total_due_paisa: 0 });
  const [profit, setProfit] = useState<ProfitSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Entry form (Income / Expense)
  const [catId, setCatId] = useState<number>(0);
  const [accId, setAccId] = useState<number>(1);
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [partyName, setPartyName] = useState('');
  const [description, setDescription] = useState('');
  const [newCatName, setNewCatName] = useState('');

  // Transfer form
  const [trfFrom, setTrfFrom] = useState<number>(1);
  const [trfTo, setTrfTo] = useState<number>(2);
  const [trfAmount, setTrfAmount] = useState('');
  const [trfNote, setTrfNote] = useState('');

  // Profit date range
  const [profitFrom, setProfitFrom] = useState('');
  const [profitTo, setProfitTo] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cbLedger, cats, entRes, cDues, sDues, prof] = await Promise.all([
        phase4Api.getCashBookLedger(),
        phase4Api.listCashbookCategories(),
        phase4Api.listCashbookEntries({
          entry_type: tab === 'income' ? 'INCOME' : tab === 'expense' ? 'EXPENSE' : undefined,
        }),
        phase4Api.getCustomerDues(),
        phase4Api.getSupplierDues(),
        phase4Api.getProfitSummary({ date_from: profitFrom || undefined, date_to: profitTo || undefined }),
      ]);
      setAccounts(cbLedger.accounts);
      setTotalBalance(cbLedger.total_balance_paisa);
      setLedger(cbLedger.entries);
      setCategories(cats);
      setEntries(entRes.items);
      setEntryTotals(entRes.totals);
      setCustDues(cDues);
      setSupDues(sDues);
      setProfit(prof);
    } catch (err) {
      setError(err instanceof ClientApiError ? (lang === 'bn' ? err.payload.message_bn : err.payload.message_en) : 'Load failed.');
    } finally {
      setLoading(false);
    }
  }, [tab, profitFrom, profitTo, lang]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeEntryType: 'INCOME' | 'EXPENSE' = tab === 'income' ? 'INCOME' : 'EXPENSE';
  const filteredCats = categories.filter((c) => c.entry_type === activeEntryType);

  useEffect(() => {
    if ((tab === 'income' || tab === 'expense') && filteredCats.length > 0 && !filteredCats.some((c) => c.id === catId)) {
      setCatId(filteredCats[0].id);
    }
  }, [tab, filteredCats, catId]);

  const handleAddEntry = async () => {
    const amt = inputTakaToPaisa(amountInput);
    if (!Number.isFinite(amt) || amt <= 0 || !catId) return;
    setError(null);
    setSuccess(null);
    try {
      await phase4Api.createCashbookEntry({
        entry_type: activeEntryType,
        category_id: catId,
        account_id: accId,
        amount_paisa: amt,
        method,
        party_name: partyName.trim(),
        description: description.trim(),
      });
      setAmountInput('');
      setPartyName('');
      setDescription('');
      setSuccess(
        activeEntryType === 'INCOME'
          ? lang === 'bn' ? 'অন্যান্য আয় সফলভাবে যোগ হয়েছে।' : 'Other income recorded.'
          : lang === 'bn' ? 'ব্যয় সফলভাবে যোগ হয়েছে।' : 'Expense recorded.'
      );
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.payload.message_bn : 'Failed to save entry.');
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    try {
      const cat = await phase4Api.createCashbookCategory({
        entry_type: activeEntryType,
        name_bn: newCatName.trim(),
        name_en: newCatName.trim(),
      });
      setNewCatName('');
      setCatId(cat.id);
      await loadAll();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.payload.message_bn : 'Category error.');
    }
  };

  const handleReverseEntry = async (id: number) => {
    try {
      await phase4Api.reverseCashbookEntry(id, lang === 'bn' ? 'ভুল এন্ট্রি বাতিল' : 'Entry reversed');
      setSuccess(lang === 'bn' ? 'এন্ট্রি রিভার্স করা হয়েছে।' : 'Entry reversed cleanly.');
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.payload.message_bn : 'Reverse failed.');
    }
  };

  const handleTransfer = async () => {
    const amt = inputTakaToPaisa(trfAmount);
    if (!Number.isFinite(amt) || amt <= 0 || trfFrom === trfTo) return;
    setError(null);
    setSuccess(null);
    try {
      await phase4Api.createTransfer({
        from_account_id: trfFrom,
        to_account_id: trfTo,
        amount_paisa: amt,
        note: trfNote.trim(),
      });
      setTrfAmount('');
      setTrfNote('');
      setSuccess(
        lang === 'bn'
          ? 'হিসাব স্থানান্তর সম্পন্ন (আয়/ব্যয় হিসেবে গণ্য নয়)।'
          : 'Transfer completed (not counted as income or expense).'
      );
      await loadAll();
      onDataChanged();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.payload.message_bn : 'Transfer failed.');
    }
  };

  const tabs: Array<{ id: TabId; bn: string; en: string }> = [
    { id: 'cashbook', bn: 'ক্যাশ বুক ও ট্রান্সফার', en: 'Cash Book' },
    { id: 'income', bn: 'অন্যান্য আয়', en: 'Other Income' },
    { id: 'expense', bn: 'ব্যয় (Expense)', en: 'Expenses' },
    { id: 'customer_due', bn: 'ক্রেতা বাকি', en: 'Customer Due' },
    { id: 'supplier_due', bn: 'সরবরাহকারী দেনা', en: 'Supplier Due' },
    { id: 'profit', bn: 'লাভ-ক্ষতি ভিত্তি', en: 'Profit Summary' },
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
          {(tab === 'income' || tab === 'expense') && (
            <button
              type="button"
              onClick={() => void downloadWithAuth(`/api/cashbook/export.csv?entry_type=${activeEntryType}`, `ots_cashbook_${activeEntryType.toLowerCase()}.csv`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          )}
          <SecondaryButton type="button" onClick={() => window.print()} className="px-3 py-1.5 text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
          </SecondaryButton>
          <SecondaryButton type="button" onClick={loadAll} className="px-3 py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
          </SecondaryButton>
        </div>
      </div>

      {/* CASH BOOK & TRANSFERS */}
      {tab === 'cashbook' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {accounts.map((acc) => (
              <div key={acc.id} className="rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs font-medium text-slate-500">{lang === 'bn' ? acc.name_bn : acc.name_en || acc.name_bn}</div>
                <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoneyPaisa(acc.current_balance_paisa, nf)}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  +{formatMoneyPaisa(acc.total_in_paisa, nf)} · -{formatMoneyPaisa(acc.total_out_paisa, nf)}
                </div>
              </div>
            ))}
          </div>

          <SectionCard
            title={lang === 'bn' ? 'হিসাব স্থানান্তর (Account Transfer)' : 'Account-to-Account Transfer'}
            subtitle={
              lang === 'bn'
                ? 'স্থানান্তরকে কখনও আয় বা ব্যয় হিসেবে গণ্য করা হয় না। মোট ক্যাশ ব্যালেন্স অপরিবর্তিত থাকে।'
                : 'Transfers never count as income or expense. Total business cash stays unchanged.'
            }
          >
            <div className="grid gap-3 sm:grid-cols-5">
              <select value={trfFrom} onChange={(e) => setTrfFrom(Number(e.target.value))} className={inputBaseClass}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{lang === 'bn' ? a.name_bn : a.name_en || a.name_bn}</option>
                ))}
              </select>
              <select value={trfTo} onChange={(e) => setTrfTo(Number(e.target.value))} className={inputBaseClass}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{lang === 'bn' ? a.name_bn : a.name_en || a.name_bn}</option>
                ))}
              </select>
              <input type="text" value={trfAmount} onChange={(e) => setTrfAmount(e.target.value)} placeholder={lang === 'bn' ? 'পরিমাণ (৳)' : 'Amount (BDT)'} className={`${inputBaseClass} font-mono`} />
              <input type="text" value={trfNote} onChange={(e) => setTrfNote(e.target.value)} placeholder={lang === 'bn' ? 'মন্তব্য' : 'Note'} className={inputBaseClass} />
              <PrimaryButton type="button" onClick={handleTransfer} disabled={trfFrom === trfTo || !trfAmount}>
                <ArrowRightLeft className="h-4 w-4" />
                <span>{lang === 'bn' ? 'ট্রান্সফার' : 'Transfer'}</span>
              </PrimaryButton>
            </div>
            <div className="mt-3 text-right text-xs text-slate-500">
              {lang === 'bn' ? 'সর্বমোট নগদ/ব্যাংক/MFS ব্যালেন্স:' : 'Total Liquid Balance:'}{' '}
              <strong className="font-mono text-sm text-slate-900 dark:text-slate-100">{formatMoneyPaisa(totalBalance, nf)}</strong>
            </div>
          </SectionCard>

          <SectionCard title={lang === 'bn' ? 'ক্যাশ বুক লেনদেন বিবরণী' : 'Cash Book Ledger'}>
            {loading ? (
              <LoadingSkeleton rows={4} />
            ) : ledger.length === 0 ? (
              <EmptyState title={lang === 'bn' ? 'কোনো ক্যাশ লেনদেন নেই' : 'No cash movements yet'} description="" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'তারিখ ও রেফারেন্স' : 'Date / Ref'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'হিসাব' : 'Account'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'বিবরণ' : 'Description'}</th>
                      <th className="pb-2 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {ledger.map((row) => (
                      <tr key={row.id} className="h-11">
                        <td className="pr-4">
                          <div className="font-mono text-xs font-semibold">{row.ref_no}</div>
                          <div className="text-[11px] text-slate-500">{formatDateTime(row.date, lang, nf)}</div>
                        </td>
                        <td className="pr-4 text-xs text-slate-700 dark:text-slate-300">{row.account_name_bn}</td>
                        <td className="pr-4 text-xs text-slate-600 dark:text-slate-400">{row.description}</td>
                        <td
                          className={`text-right font-mono text-xs font-semibold tabular-nums ${
                            row.direction === 'IN'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : row.direction === 'OUT'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-[#0A7B9C] dark:text-[#1FBBE8]'
                          }`}
                        >
                          {row.direction === 'IN' ? '+' : row.direction === 'OUT' ? '-' : '↔ '}
                          {formatMoneyPaisa(row.amount_paisa, nf)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* INCOME & EXPENSE */}
      {(tab === 'income' || tab === 'expense') && (
        <div className="grid gap-6 lg:grid-cols-12">
          <SectionCard
            className="lg:col-span-4"
            title={tab === 'income' ? (lang === 'bn' ? 'নতুন অন্যান্য আয়' : 'Record Other Income') : (lang === 'bn' ? 'নতুন ব্যয় এন্ট্রি' : 'Record Expense')}
            subtitle={
              tab === 'income'
                ? lang === 'bn'
                  ? 'বিক্রয় আয় এখানে পুনরায় যোগ করবেন না।'
                  : 'Do not duplicate sales revenue here.'
                : lang === 'bn'
                  ? 'পণ্য ক্রয় ব্যয় হিসেবে নয়, ক্রয় মডিউলে যোগ করুন।'
                  : 'Record inventory purchases in Purchases, not as expenses.'
            }
          >
            <div className="space-y-3">
              <FormField label={lang === 'bn' ? 'ক্যাটাগরি' : 'Category'} required>
                <select value={catId} onChange={(e) => setCatId(Number(e.target.value))} className={inputBaseClass}>
                  {filteredCats.map((c) => (
                    <option key={c.id} value={c.id}>{lang === 'bn' ? c.name_bn : c.name_en || c.name_bn}</option>
                  ))}
                </select>
                <div className="mt-1.5 flex gap-1.5">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder={lang === 'bn' ? 'নতুন ক্যাটাগরি...' : 'Custom category...'}
                    className={`${inputBaseClass} py-1 text-xs`}
                  />
                  <SecondaryButton type="button" onClick={handleAddCategory} className="px-2.5 py-1 text-xs">
                    +
                  </SecondaryButton>
                </div>
              </FormField>
              <FormField label={lang === 'bn' ? 'হিসাব' : 'Account'}>
                <select value={accId} onChange={(e) => setAccId(Number(e.target.value))} className={inputBaseClass}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{lang === 'bn' ? a.name_bn : a.name_en || a.name_bn}</option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'পরিমাণ (৳)' : 'Amount (BDT)'} required>
                <input type="text" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} className={`${inputBaseClass} font-mono`} />
              </FormField>
              <FormField label={lang === 'bn' ? 'মাধ্যম' : 'Method'}>
                <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputBaseClass}>
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>{labelOf(PAYMENT_METHOD_LABELS, m, lang)}</option>
                  ))}
                </select>
              </FormField>
              <FormField label={lang === 'bn' ? 'বিবরণ' : 'Description'}>
                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className={inputBaseClass} />
              </FormField>
              <PrimaryButton type="button" onClick={handleAddEntry} className="w-full" disabled={!amountInput || !catId}>
                {tab === 'income' ? (lang === 'bn' ? 'আয় সংরক্ষণ করুন' : 'Save Income') : (lang === 'bn' ? 'ব্যয় সংরক্ষণ করুন' : 'Save Expense')}
              </PrimaryButton>
            </div>
          </SectionCard>

          <SectionCard
            className="lg:col-span-8"
            title={tab === 'income' ? (lang === 'bn' ? 'অন্যান্য আয়ের তালিকা' : 'Other Income Entries') : (lang === 'bn' ? 'ব্যয়ের তালিকা' : 'Expense Entries')}
            subtitle={
              lang === 'bn'
                ? `মোট সক্রিয়: ${formatMoneyPaisa(tab === 'income' ? entryTotals.total_income_paisa : entryTotals.total_expense_paisa, nf)}`
                : `Active Total: ${formatMoneyPaisa(tab === 'income' ? entryTotals.total_income_paisa : entryTotals.total_expense_paisa, nf)}`
            }
          >
            {entries.length === 0 ? (
              <EmptyState title={lang === 'bn' ? 'কোনো এন্ট্রি নেই' : 'No entries recorded yet'} description="" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'নম্বর ও তারিখ' : 'No / Date'}</th>
                      <th className="pb-2 pr-4">{lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}</th>
                      <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                      <th className="pb-2 text-right">{lang === 'bn' ? 'অবস্থা / কাজ' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {entries.map((e) => (
                      <tr key={e.id} className="h-11">
                        <td className="pr-4">
                          <div className="font-mono text-xs font-semibold">{e.entry_no}</div>
                          <div className="text-[11px] text-slate-500">{formatDateTime(e.entry_date, lang, nf)}</div>
                        </td>
                        <td className="pr-4 text-xs">
                          <div className="font-medium text-slate-800 dark:text-slate-200">
                            {lang === 'bn' ? e.category_name_bn : e.category_name_en || e.category_name_bn}
                          </div>
                          {e.description && <div className="text-[11px] text-slate-500">{e.description}</div>}
                        </td>
                        <td className="pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatMoneyPaisa(e.amount_paisa, nf)}
                        </td>
                        <td className="text-right text-xs">
                          {e.status === 'POSTED' && e.is_reversal === 0 ? (
                            <button
                              type="button"
                              onClick={() => handleReverseEntry(e.id)}
                              className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>{lang === 'bn' ? 'রিভার্স' : 'Reverse'}</span>
                            </button>
                          ) : (
                            <span className="text-slate-400">
                              {e.is_reversal === 1 ? (lang === 'bn' ? 'রিভার্সাল' : 'Reversal') : (lang === 'bn' ? 'বাতিলকৃত' : 'Reversed')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* CUSTOMER DUE */}
      {tab === 'customer_due' && (
        <SectionCard
          title={lang === 'bn' ? 'ক্রেতা বাকি ব্যবস্থাপনা' : 'Customer Due Management'}
          subtitle={`${lang === 'bn' ? 'মোট পাওনা:' : 'Total Receivable:'} ${formatMoneyPaisa(custDues.total_due_paisa, nf)}`}
        >
          {custDues.customers.length === 0 ? (
            <EmptyState title={lang === 'bn' ? 'কোনো বকেয়া ক্রেতা নেই' : 'No outstanding customer dues'} description="" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'ক্রেতা' : 'Customer'}</th>
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'ফোন' : 'Phone'}</th>
                    <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'বকেয়া চালান' : 'Unpaid Invoices'}</th>
                    <th className="pb-2 text-right">{lang === 'bn' ? 'মোট বাকি' : 'Balance Due'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {custDues.customers.map((c) => (
                    <tr key={c.id} className="h-11">
                      <td className="pr-4 font-medium">{c.name} <span className="font-mono text-[11px] text-slate-500">({c.code})</span></td>
                      <td className="pr-4 font-mono text-xs text-slate-500">{c.phone || '—'}</td>
                      <td className="pr-4 text-right font-mono text-xs">{c.unpaid_invoice_count}</td>
                      <td className="text-right font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">
                        {formatMoneyPaisa(c.current_balance_paisa, nf)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* SUPPLIER DUE */}
      {tab === 'supplier_due' && (
        <SectionCard
          title={lang === 'bn' ? 'সরবরাহকারী দেনা ব্যবস্থাপনা' : 'Supplier Due Management'}
          subtitle={`${lang === 'bn' ? 'মোট দেনা:' : 'Total Payable:'} ${formatMoneyPaisa(supDues.total_due_paisa, nf)}`}
        >
          {supDues.suppliers.length === 0 ? (
            <EmptyState title={lang === 'bn' ? 'কোনো বকেয়া সরবরাহকারী নেই' : 'No outstanding supplier payables'} description="" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'সরবরাহকারী' : 'Supplier'}</th>
                    <th className="pb-2 pr-4">{lang === 'bn' ? 'ফোন' : 'Phone'}</th>
                    <th className="pb-2 pr-4 text-right">{lang === 'bn' ? 'বকেয়া ক্রয়' : 'Unpaid Purchases'}</th>
                    <th className="pb-2 text-right">{lang === 'bn' ? 'মোট দেনা' : 'Balance Payable'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {supDues.suppliers.map((s) => (
                    <tr key={s.id} className="h-11">
                      <td className="pr-4 font-medium">{s.company_name} <span className="font-mono text-[11px] text-slate-500">({s.code})</span></td>
                      <td className="pr-4 font-mono text-xs text-slate-500">{s.phone || '—'}</td>
                      <td className="pr-4 text-right font-mono text-xs">{s.unpaid_purchase_count}</td>
                      <td className="text-right font-mono text-xs font-bold tabular-nums text-red-600 dark:text-red-400">
                        {formatMoneyPaisa(s.current_balance_paisa, nf)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* PROFIT FOUNDATION */}
      {tab === 'profit' && profit && (
        <SectionCard
          title={lang === 'bn' ? 'লাভ-ক্ষতি হিসাব ভিত্তি (Profit Calculation Foundation)' : 'Profit Calculation Foundation'}
          subtitle={
            lang === 'bn'
              ? 'ভ্যাট/ট্যাক্স বিক্রয় আয় থেকে বাদ দেওয়া হয়েছে এবং নগদ আদায় পৃথকভাবে দেখানো হয়েছে।'
              : 'Tax/VAT is strictly excluded from revenue. Cash collected is shown separately.'
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" value={profitFrom} onChange={(e) => setProfitFrom(e.target.value)} className={`${inputBaseClass} w-auto py-1 text-xs`} />
              <input type="date" value={profitTo} onChange={(e) => setProfitTo(e.target.value)} className={`${inputBaseClass} w-auto py-1 text-xs`} />
            </div>
          }
        >
          <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {[
              [lang === 'bn' ? 'মোট বিক্রয় (কর বাদে, ছাড়ের আগে)' : 'Gross Sales (excl. tax)', profit.gross_sales_paisa, ''],
              [lang === 'bn' ? '(-) মোট ছাড়' : '(-) Discounts', -profit.discounts_paisa, 'text-amber-700 dark:text-amber-400'],
              [lang === 'bn' ? '(-) বিক্রয় ফেরত' : '(-) Sales Returns', -profit.sales_returns_paisa, 'text-red-600 dark:text-red-400'],
              [lang === 'bn' ? '= নিট বিক্রয় (Net Sales)' : '= Net Sales', profit.net_sales_paisa, 'font-bold text-slate-900 dark:text-slate-100'],
              [lang === 'bn' ? '(-) বিক্রিত পণ্যের খরচ (COGS, ফেরত সমন্বিত)' : '(-) Net COGS', -profit.net_cogs_paisa, 'text-slate-600 dark:text-slate-400'],
              [lang === 'bn' ? '= মোট লাভ (Gross Profit)' : '= Gross Profit', profit.gross_profit_paisa, 'font-bold text-[#0A7B9C] dark:text-[#1FBBE8]'],
              [lang === 'bn' ? '(-) পরিচালন ব্যয় (Operating Expenses)' : '(-) Operating Expenses', -profit.operating_expenses_paisa, 'text-red-600 dark:text-red-400'],
              [lang === 'bn' ? '= পরিচালন লাভ (Operating Profit)' : '= Operating Profit', profit.operating_profit_paisa, 'font-semibold'],
              [lang === 'bn' ? '(+) অন্যান্য আয় (Other Income)' : '(+) Other Income', profit.other_income_paisa, 'text-emerald-700 dark:text-emerald-400'],
              [lang === 'bn' ? '= নিট লাভ / ক্ষতি (Net Profit)' : '= Net Profit', profit.net_profit_paisa, profit.net_profit_paisa >= 0 ? 'font-bold text-emerald-700 dark:text-emerald-400 text-base' : 'font-bold text-red-600 dark:text-red-400 text-base'],
            ].map(([label, val, cls]) => (
              <div key={String(label)} className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600 dark:text-slate-300">{label}</dt>
                <dd className={`font-mono tabular-nums ${cls}`}>{formatMoneyPaisa(Number(val), nf)}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 grid gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div>
              <div className="text-slate-500">{lang === 'bn' ? 'আদায়কৃত নগদ (পৃথক)' : 'Actual Cash Collected'}</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">{formatMoneyPaisa(profit.cash_collected_paisa, nf)}</div>
            </div>
            <div>
              <div className="text-slate-500">{lang === 'bn' ? 'সংগৃহীত ভ্যাট/ট্যাক্স (আয় নয়)' : 'Tax Collected (excl. revenue)'}</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">{formatMoneyPaisa(profit.tax_collected_excl_revenue_paisa, nf)}</div>
            </div>
            <div>
              <div className="text-slate-500">{lang === 'bn' ? 'মোট নগদ বহির্গমন' : 'Total Cash Outflow'}</div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums">{formatMoneyPaisa(profit.cash_outflow_paisa, nf)}</div>
            </div>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
