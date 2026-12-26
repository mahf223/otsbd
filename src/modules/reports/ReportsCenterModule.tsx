import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { downloadWithAuth } from '../../lib/auth-token';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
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
import { ShopLogo } from '../../components/ui/ShopLogo';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateTime, formatInteger, formatMoneyPaisa } from '../../i18n/translations';
import { ClientApiError } from '../../lib/api';
import { formatMilliQty, phase2Api } from '../../lib/phase2-api';
import { PAYMENT_METHOD_LABELS, labelOf } from '../../lib/phase3-api';
import { phase4Api } from '../../lib/phase4-api';
import {
  phase5Api,
  type GenericReportResponse,
  type ReportFilterParams,
} from '../../lib/phase5-api';
import type { BusinessProfile, Language, NumeralFormat } from '../../types/app';
import type { CategoryRow, CustomerRow, SupplierRow } from '../../types/phase2';
import type { CashAccount } from '../../types/phase4';

type ReportCategory =
  | 'sales'
  | 'purchases'
  | 'inventory'
  | 'profit-loss'
  | 'customers'
  | 'suppliers'
  | 'due-payment'
  | 'income-expense'
  | 'cashbook'
  | 'returns';

const EXPORT_TYPE_MAP: Record<ReportCategory, string> = {
  sales: 'sales',
  purchases: 'purchase',
  inventory: 'inventory',
  'profit-loss': 'profit_loss',
  customers: 'customer',
  suppliers: 'supplier',
  'due-payment': 'due_payment',
  'income-expense': 'income_expense',
  cashbook: 'cashbook',
  returns: 'returns',
};

const REPORT_CATEGORIES: Array<{ id: ReportCategory; bn: string; en: string }> = [
  { id: 'sales', bn: 'বিক্রয় রিপোর্ট', en: 'Sales Reports' },
  { id: 'purchases', bn: 'ক্রয় রিপোর্ট', en: 'Purchase Reports' },
  { id: 'inventory', bn: 'ইনভেন্টরি রিপোর্ট', en: 'Inventory Reports' },
  { id: 'profit-loss', bn: 'লাভ ও ক্ষতি (P&L)', en: 'Profit & Loss' },
  { id: 'customers', bn: 'ক্রেতা রিপোর্ট', en: 'Customer Reports' },
  { id: 'suppliers', bn: 'সরবরাহকারী রিপোর্ট', en: 'Supplier Reports' },
  { id: 'due-payment', bn: 'বাকি ও পেমেন্ট', en: 'Due & Payments' },
  { id: 'income-expense', bn: 'আয় ও ব্যয় রিপোর্ট', en: 'Income & Expense' },
  { id: 'cashbook', bn: 'ক্যাশ বুক রিপোর্ট', en: 'Cash Book' },
  { id: 'returns', bn: 'ফেরত রিপোর্ট', en: 'Return Reports' },
];

const SUB_REPORTS: Record<ReportCategory, Array<{ id: string; bn: string; en: string }>> = {
  sales: [
    { id: 'daily', bn: 'দৈনিক', en: 'Daily' },
    { id: 'weekly', bn: 'সাপ্তাহিক', en: 'Weekly' },
    { id: 'monthly', bn: 'মাসিক', en: 'Monthly' },
    { id: 'yearly', bn: 'বার্ষিক', en: 'Yearly' },
    { id: 'invoice_wise', bn: 'চালানভিত্তিক', en: 'Invoice-wise' },
    { id: 'product_wise', bn: 'পণ্যভিত্তিক', en: 'Product-wise' },
    { id: 'category_wise', bn: 'ক্যাটাগরিভিত্তিক', en: 'Category-wise' },
    { id: 'customer_wise', bn: 'ক্রেতাভিত্তিক', en: 'Customer-wise' },
    { id: 'payment_method', bn: 'পেমেন্ট পদ্ধতি', en: 'Payment Method' },
    { id: 'discount', bn: 'ছাড় রিপোর্ট', en: 'Discounts' },
    { id: 'sales_return', bn: 'বিক্রয় ফেরত', en: 'Sales Returns' },
    { id: 'best_selling', bn: 'সর্বোচ্চ বিক্রীত', en: 'Best Selling' },
    { id: 'least_selling', bn: 'সর্বনিম্ন বিক্রীত', en: 'Least Selling' },
  ],
  purchases: [
    { id: 'daily', bn: 'দৈনিক', en: 'Daily' },
    { id: 'monthly', bn: 'মাসিক', en: 'Monthly' },
    { id: 'yearly', bn: 'বার্ষিক', en: 'Yearly' },
    { id: 'supplier_wise', bn: 'সরবরাহকারীভিত্তিক', en: 'Supplier-wise' },
    { id: 'product_wise', bn: 'পণ্যভিত্তিক', en: 'Product-wise' },
    { id: 'payment', bn: 'পেমেন্ট', en: 'Payments' },
    { id: 'due', bn: 'বকেয়া ক্রয়', en: 'Dues' },
    { id: 'return', bn: 'ক্রয় ফেরত', en: 'Returns' },
  ],
  inventory: [
    { id: 'current', bn: 'বর্তমান স্টক', en: 'Current Stock' },
    { id: 'low_stock', bn: 'কম স্টক', en: 'Low Stock' },
    { id: 'out_of_stock', bn: 'স্টক শেষ', en: 'Out of Stock' },
    { id: 'movement', bn: 'স্টক মুভমেন্ট', en: 'Movements' },
    { id: 'adjustment', bn: 'স্টক সমন্বয়', en: 'Adjustments' },
    { id: 'valuation', bn: 'ভ্যালুয়েশন (WAC)', en: 'Valuation' },
    { id: 'aging', bn: 'ইনভেন্টরি এজিং', en: 'Aging' },
    { id: 'expiry', bn: 'মেয়াদোত্তীর্ণ', en: 'Expiry' },
  ],
  'profit-loss': [],
  customers: [
    { id: 'sales', bn: 'ক্রেতাভিত্তিক বিক্রয়', en: 'Customer Sales' },
    { id: 'top', bn: 'শীর্ষ ক্রেতা', en: 'Top Customers' },
    { id: 'payments', bn: 'পেমেন্ট ইতিহাস', en: 'Payments' },
    { id: 'dues', bn: 'বকেয়া ক্রেতা', en: 'Outstanding Dues' },
    { id: 'returns', bn: 'ফেরত তালিকা', en: 'Returns' },
    { id: 'statement', bn: 'অ্যাকাউন্ট স্টেটমেন্ট', en: 'Account Statement' },
  ],
  suppliers: [
    { id: 'purchases', bn: 'ক্রয় ইতিহাস', en: 'Purchases' },
    { id: 'payments', bn: 'পেমেন্ট ইতিহাস', en: 'Payments' },
    { id: 'dues', bn: 'প্রদেয় দেনা', en: 'Outstanding Dues' },
    { id: 'returns', bn: 'ফেরত তালিকা', en: 'Returns' },
    { id: 'statement', bn: 'অ্যাকাউন্ট স্টেটমেন্ট', en: 'Account Statement' },
  ],
  'due-payment': [],
  'income-expense': [
    { id: 'monthly_summary', bn: 'মাসিক সারসংক্ষেপ', en: 'Monthly Summary' },
    { id: 'daily_income', bn: 'দৈনিক আয়', en: 'Daily Income' },
    { id: 'daily_expense', bn: 'দৈনিক ব্যয়', en: 'Daily Expense' },
    { id: 'expense_by_category', bn: 'খাতভিত্তিক ব্যয়', en: 'Expense by Category' },
    { id: 'income_by_category', bn: 'খাতভিত্তিক আয়', en: 'Income by Category' },
    { id: 'trend', bn: 'ব্যয়ের প্রবণতা', en: 'Expense Trend' },
  ],
  cashbook: [],
  returns: [],
};

const COL_LABELS: Record<string, [string, string]> = {
  period: ['সময়কাল', 'Period'],
  invoice_no: ['চালান নং', 'Invoice No'],
  purchase_no: ['ক্রয় নং', 'Purchase No'],
  return_no: ['ফেরত নং', 'Return No'],
  payment_no: ['পেমেন্ট নং', 'Payment No'],
  entry_no: ['এন্ট্রি নং', 'Entry No'],
  adjustment_no: ['সমন্বয় নং', 'Adjustment No'],
  ref_no: ['রেফারেন্স নং', 'Ref No'],
  ref_doc_no: ['মূল নথি', 'Ref Doc'],
  original_invoice_no: ['মূল চালান', 'Orig. Invoice'],
  original_purchase_no: ['মূল ক্রয়', 'Orig. Purchase'],
  sale_date: ['তারিখ', 'Date'],
  purchase_date: ['তারিখ', 'Date'],
  return_date: ['তারিখ', 'Date'],
  paid_date: ['তারিখ', 'Date'],
  entry_date: ['তারিখ', 'Date'],
  tx_date: ['তারিখ', 'Date'],
  movement_date: ['তারিখ', 'Date'],
  adjustment_date: ['তারিখ', 'Date'],
  customer_name: ['ক্রেতা', 'Customer'],
  supplier_name: ['সরবরাহকারী', 'Supplier'],
  company_name: ['প্রতিষ্ঠান', 'Company'],
  name: ['নাম', 'Name'],
  party_name: ['পক্ষ', 'Party'],
  phone: ['মোবাইল', 'Phone'],
  code: ['কোড', 'Code'],
  product_name_bn: ['পণ্য', 'Product'],
  product_name_snapshot: ['পণ্য', 'Product'],
  sku: ['SKU', 'SKU'],
  sku_snapshot: ['SKU', 'SKU'],
  category_name_bn: ['ক্যাটাগরি', 'Category'],
  method: ['পদ্ধতি', 'Method'],
  refund_method: ['রিফান্ড পদ্ধতি', 'Refund Method'],
  tx_type: ['ধরন', 'Type'],
  return_type: ['ফেরতের ধরন', 'Return Type'],
  movement_type: ['মুভমেন্ট', 'Movement'],
  adjustment_type: ['সমন্বয় ধরন', 'Adj. Type'],
  direction: ['দিক', 'Direction'],
  party_type: ['পক্ষের ধরন', 'Party Type'],
  description: ['বিবরণ', 'Description'],
  description_bn: ['বিবরণ', 'Description'],
  reason: ['কারণ', 'Reason'],
  reference_note: ['নোট', 'Note'],
  status: ['অবস্থা', 'Status'],
  payment_status: ['পেমেন্ট অবস্থা', 'Payment'],
  stock_status: ['স্টক অবস্থা', 'Stock Status'],
  invoice_count: ['চালান', 'Invoices'],
  purchase_count: ['ক্রয়', 'Purchases'],
  payment_count: ['পেমেন্ট', 'Payments'],
  entry_count: ['এন্ট্রি', 'Entries'],
  days_since_last_sale: ['অব্যবহৃত দিন', 'Idle Days'],
  qty_milli: ['পরিমাণ', 'Qty'],
  stock_qty_milli: ['বর্তমান স্টক', 'Stock'],
  low_stock_alert_milli: ['সতর্ক সীমা', 'Alert Level'],
  quantity_delta_milli: ['পরিবর্তন', 'Delta'],
  balance_after_milli: ['ব্যালেন্স', 'After Qty'],
  system_qty_milli: ['সিস্টেম স্টক', 'System'],
  counted_qty_milli: ['গণনাকৃত', 'Counted'],
  delta_qty_milli: ['পার্থক্য', 'Diff'],
  gross_sales_paisa: ['মোট বিক্রয়', 'Gross Sales'],
  discount_paisa: ['ছাড়', 'Discount'],
  returns_paisa: ['ফেরত', 'Returns'],
  net_sales_paisa: ['নিট বিক্রয়', 'Net Sales'],
  sales_paisa: ['বিক্রয়', 'Sales'],
  vat_paisa: ['ভ্যাট', 'VAT'],
  total_paisa: ['মোট', 'Total'],
  paid_paisa: ['পরিশোধিত', 'Paid'],
  due_paisa: ['বাকি', 'Due'],
  cogs_paisa: ['ক্রয়মূল্য (COGS)', 'COGS'],
  gross_profit_paisa: ['মোট লাভ', 'Gross Profit'],
  total_purchased_paisa: ['মোট ক্রয়', 'Purchased'],
  total_paid_paisa: ['পরিশোধিত', 'Paid'],
  total_due_paisa: ['বাকি', 'Due'],
  total_cost_paisa: ['মোট খরচ', 'Total Cost'],
  avg_unit_cost_paisa: ['গড় দর', 'Avg Cost'],
  avg_cost_paisa: ['গড় ক্রয়মূল্য', 'Avg Cost'],
  unit_cost_paisa: ['একক দর', 'Unit Cost'],
  sale_price_paisa: ['বিক্রয়মূল্য', 'Sale Price'],
  cost_value_paisa: ['ক্রয়মূল্য মান', 'Cost Value'],
  retail_value_paisa: ['বিক্রয়মূল্য মান', 'Retail Value'],
  potential_profit_paisa: ['সম্ভাব্য লাভ', 'Est. Profit'],
  income_paisa: ['আয়', 'Income'],
  expense_paisa: ['ব্যয়', 'Expense'],
  net_paisa: ['নিট', 'Net'],
  total_amount_paisa: ['মোট পরিমাণ', 'Total'],
  amount_paisa: ['পরিমাণ', 'Amount'],
  debit_paisa: ['ডেবিট', 'Debit'],
  credit_paisa: ['ক্রেডিট', 'Credit'],
  cash_in_paisa: ['ক্যাশ ইন', 'Cash In'],
  cash_out_paisa: ['ক্যাশ আউট', 'Cash Out'],
  running_balance_paisa: ['চলতি জের', 'Running Bal.'],
  refund_paisa: ['রিফান্ড', 'Refund'],
  due_adjustment_paisa: ['বাকি সমন্বয়', 'Due Adj.'],
  current_balance_paisa: ['বর্তমান জের', 'Balance'],
  opening_balance_paisa: ['প্রারম্ভিক জের', 'Opening Bal.'],
  credit_limit_paisa: ['ক্রেডিট সীমা', 'Credit Limit'],
};

const SUMMARY_LABELS: Record<string, [string, string, 'money' | 'int' | 'text']> = {
  total_invoices: ['মোট চালান', 'Total Invoices', 'int'],
  gross_sales_paisa: ['মোট বিক্রয়', 'Gross Sales', 'money'],
  total_discounts_paisa: ['মোট ছাড়', 'Discounts', 'money'],
  sales_returns_paisa: ['বিক্রয় ফেরত', 'Sales Returns', 'money'],
  net_sales_paisa: ['নিট বিক্রয়', 'Net Sales', 'money'],
  total_payments_received_paisa: ['নগদ আদায়', 'Payments Received', 'money'],
  outstanding_sales_due_paisa: ['বকেয়া পাওনা', 'Sales Due', 'money'],
  cogs_paisa: ['COGS (ক্রয়মূল্য)', 'COGS', 'money'],
  gross_profit_paisa: ['মোট লাভ', 'Gross Profit', 'money'],
  total_purchases_count: ['মোট ক্রয় চালান', 'Purchases', 'int'],
  total_purchases_paisa: ['মোট ক্রয়', 'Total Purchases', 'money'],
  total_purchase_returns_paisa: ['ক্রয় ফেরত', 'Purchase Returns', 'money'],
  net_purchases_paisa: ['নিট ক্রয়', 'Net Purchases', 'money'],
  total_supplier_payments_paisa: ['সরবরাহকারী পেমেন্ট', 'Supplier Payments', 'money'],
  outstanding_supplier_dues_paisa: ['প্রদেয় দেনা', 'Supplier Due', 'money'],
  total_products: ['মোট পণ্য', 'Total Products', 'int'],
  low_stock_count: ['কম স্টক', 'Low Stock', 'int'],
  out_of_stock_count: ['স্টক শেষ', 'Out of Stock', 'int'],
  total_cost_value_paisa: ['ইনভেন্টরি ক্রয়মূল্য', 'Inventory Cost', 'money'],
  total_retail_value_paisa: ['আনুমানিক বিক্রয়মূল্য', 'Est. Retail Value', 'money'],
  potential_profit_paisa: ['সম্ভাব্য লাভ', 'Est. Profit', 'money'],
  total_receivable_paisa: ['মোট ক্রেতা পাওনা', 'Customer Receivables', 'money'],
  total_payable_paisa: ['মোট সরবরাহকারী দেনা', 'Supplier Payables', 'money'],
  total_income_paisa: ['অন্যান্য আয়', 'Other Income', 'money'],
  total_expense_paisa: ['পরিচালন ব্যয়', 'Operating Expenses', 'money'],
  net_cash_movement_paisa: ['নিট নগদ প্রবাহ', 'Net Cash Flow', 'money'],
  opening_balance_paisa: ['প্রারম্ভিক জের', 'Opening Balance', 'money'],
  total_debit_paisa: ['মোট ডেবিট', 'Total Debit', 'money'],
  total_credit_paisa: ['মোট ক্রেডিট', 'Total Credit', 'money'],
  total_cash_in_paisa: ['মোট ক্যাশ ইন', 'Total Cash In', 'money'],
  total_cash_out_paisa: ['মোট ক্যাশ আউট', 'Total Cash Out', 'money'],
  closing_balance_paisa: ['সমাপনী জের', 'Closing Balance', 'money'],
  sale_returns_paisa: ['বিক্রয় ফেরত', 'Sales Returns', 'money'],
  purchase_returns_paisa: ['ক্রয় ফেরত', 'Purchase Returns', 'money'],
  total_refunds_paisa: ['মোট রিফান্ড', 'Total Refunds', 'money'],
  total_due_adjustments_paisa: ['বাকি সমন্বয়', 'Due Adjustments', 'money'],
  total_collected_paisa: ['মোট আদায়', 'Total Collected', 'money'],
  total_paid_out_paisa: ['মোট প্রদান', 'Total Paid Out', 'money'],
};

const HIDDEN_COLS = new Set([
  'id',
  'product_id',
  'category_id',
  'customer_id',
  'supplier_id',
  'product_name_en',
  'category_name_en',
  'unit_symbol_bn',
  'unit_symbol_en',
  'description_en',
  'last_movement_at',
  'sold_at',
  'address',
]);

export function ReportsCenterModule({
  profile,
  lang,
  numeralFormat: nf,
}: {
  profile: BusinessProfile;
  lang: Language;
  numeralFormat: NumeralFormat;
}) {
  const { authStatus, logoVersion } = useAuth();
  const [category, setCategory] = useState<ReportCategory>('sales');
  const [subType, setSubType] = useState<string>('daily');
  const [preset, setPreset] = useState<string>('this_month');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [customerId, setCustomerId] = useState<string>('');
  const [supplierId, setSupplierId] = useState<string>('');
  const [categoryFilterId, setCategoryFilterId] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [page, setPage] = useState(1);

  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [accounts, setAccounts] = useState<CashAccount[]>([]);

  const [data, setData] = useState<GenericReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [printOrientation, setPrintOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  // Load filter dropdown options once from SQLite
  useEffect(() => {
    Promise.all([
      phase2Api.listCustomers({ limit: 200 }),
      phase2Api.listSuppliers({ limit: 200 }),
      phase2Api.listCategories(),
      phase4Api.listCashAccounts(),
    ])
      .then(([cRes, sRes, catRows, accRes]) => {
        setCustomers(cRes.items);
        setSuppliers(sRes.items);
        setCategories(catRows);
        setAccounts(accRes.accounts);
      })
      .catch(() => {});
  }, []);

  const currentFilter: ReportFilterParams = useMemo(
    () => ({
      sub_type: SUB_REPORTS[category].length > 0 ? subType : undefined,
      preset: preset === 'custom' ? undefined : preset,
      date_from: preset === 'custom' && dateFrom ? dateFrom : undefined,
      date_to: preset === 'custom' && dateTo ? dateTo : undefined,
      customer_id: customerId ? Number(customerId) : undefined,
      supplier_id: supplierId ? Number(supplierId) : undefined,
      category_id: categoryFilterId ? Number(categoryFilterId) : undefined,
      account_id: accountId ? Number(accountId) : undefined,
      payment_method: paymentMethod !== 'ALL' ? paymentMethod : undefined,
      q: searchQ.trim() || undefined,
      page,
      limit: 25,
    }),
    [category, subType, preset, dateFrom, dateTo, customerId, supplierId, categoryFilterId, accountId, paymentMethod, searchQ, page]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await phase5Api.fetchReport(category, currentFilter);
      setData(res);
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? lang === 'bn'
            ? err.payload.message_bn
            : err.payload.message_en
          : lang === 'bn'
            ? 'রিপোর্ট লোড করা যায়নি।'
            : 'Failed to load report.'
      );
    } finally {
      setLoading(false);
    }
  }, [category, currentFilter, lang]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleSelectCategory = (next: ReportCategory) => {
    setCategory(next);
    const subs = SUB_REPORTS[next];
    setSubType(subs.length > 0 ? subs[0].id : '');
    setPage(1);
  };

  const handleResetFilters = () => {
    setPreset('this_month');
    setDateFrom('');
    setDateTo('');
    setCustomerId('');
    setSupplierId('');
    setCategoryFilterId('');
    setAccountId('');
    setPaymentMethod('ALL');
    setSearchQ('');
    setPage(1);
  };

  const handlePrintPdf = () => {
    setShowPrintPreview(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const tableRows = data?.items ?? [];
  const visibleCols = useMemo(() => {
    if (tableRows.length === 0) return [];
    return Object.keys(tableRows[0]).filter((k) => !HIDDEN_COLS.has(k));
  }, [tableRows]);

  const formatCell = (col: string, row: Record<string, unknown>) => {
    const val = row[col];
    if (val === null || val === undefined || val === '') return '—';
    if (col === 'description_bn' && lang === 'en' && row.description_en) {
      return String(row.description_en);
    }
    if (col === 'product_name_bn' && lang === 'en' && row.product_name_en) {
      return String(row.product_name_en);
    }
    if (col === 'category_name_bn' && lang === 'en' && row.category_name_en) {
      return String(row.category_name_en);
    }
    if (col.endsWith('_paisa')) {
      return formatMoneyPaisa(Number(val), nf);
    }
    if (col.endsWith('_milli')) {
      return formatMilliQty(Number(val), nf);
    }
    if (col.endsWith('_count') || col === 'days_since_last_sale') {
      return formatInteger(Number(val), nf);
    }
    if (col === 'method' || col === 'refund_method') {
      const m = String(val) as keyof typeof PAYMENT_METHOD_LABELS;
      return PAYMENT_METHOD_LABELS[m] ? labelOf(PAYMENT_METHOD_LABELS, m, lang) : String(val);
    }
    return String(val);
  };

  const summaryEntries = useMemo(() => {
    if (!data?.summary) return [];
    return Object.entries(data.summary)
      .filter(([k]) => Boolean(SUMMARY_LABELS[k]))
      .slice(0, 8);
  }, [data]);

  const activeCatDef = REPORT_CATEGORIES.find((c) => c.id === category)!;
  const activeSubDef = SUB_REPORTS[category].find((s) => s.id === subType);
  const fullTitle = activeSubDef
    ? `${lang === 'bn' ? activeCatDef.bn : activeCatDef.en} — ${lang === 'bn' ? activeSubDef.bn : activeSubDef.en}`
    : lang === 'bn'
      ? activeCatDef.bn
      : activeCatDef.en;
  const shopDisplay = lang === 'bn' ? profile.shop_name_bn : profile.shop_name_en || profile.shop_name_bn;

  const exportType = EXPORT_TYPE_MAP[category];
  const xlsxUrl = phase5Api.getExportUrl('xlsx', exportType, { ...currentFilter, page: undefined, limit: undefined }, lang);
  const csvUrl = phase5Api.getExportUrl('csv', exportType, { ...currentFilter, page: undefined, limit: undefined }, lang);

  return (
    <div className="space-y-6">
      {/* Category Selector Grid */}
      <div className="ots-no-print flex flex-wrap gap-2">
        {REPORT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => handleSelectCategory(c.id)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              category === c.id
                ? 'border-[#0A7B9C] bg-[#0A7B9C] text-white dark:border-[#1FBBE8] dark:bg-[#1FBBE8] dark:text-slate-950'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {lang === 'bn' ? c.bn : c.en}
          </button>
        ))}
      </div>

      {/* Sub-report tabs */}
      {SUB_REPORTS[category].length > 0 && (
        <div className="ots-no-print flex flex-wrap gap-1.5 border-b border-slate-200 pb-3 dark:border-slate-800">
          {SUB_REPORTS[category].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSubType(s.id);
                setPage(1);
              }}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subType === s.id
                  ? 'bg-[#1FBBE8]/15 text-[#086580] font-semibold dark:text-[#66d7f5]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {lang === 'bn' ? s.bn : s.en}
            </button>
          ))}
        </div>
      )}

      {/* Universal Report Filters */}
      <div className="ots-no-print">
        <SectionCard
          title={lang === 'bn' ? 'ইউনিভার্সাল রিপোর্ট ফিল্টার' : 'Universal Report Filters'}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton type="button" onClick={handleResetFilters} className="text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
              </SecondaryButton>
              <button
                type="button"
                onClick={() => void downloadWithAuth(xlsxUrl, `OTS_${exportType}.xlsx`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>XLSX</span>
              </button>
              <button
                type="button"
                onClick={() => void downloadWithAuth(csvUrl, `OTS_${exportType}.csv`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
              <select
                value={printOrientation}
                onChange={(e) => setPrintOrientation(e.target.value as 'portrait' | 'landscape')}
                aria-label="Print orientation"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="portrait">{lang === 'bn' ? 'A4 পোর্ট্রেট' : 'A4 Portrait'}</option>
                <option value="landscape">{lang === 'bn' ? 'A4 ল্যান্ডস্কেপ' : 'A4 Landscape'}</option>
              </select>
              <PrimaryButton type="button" onClick={handlePrintPdf} className="text-xs">
                <Printer className="h-3.5 w-3.5" />
                <span>{lang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}</span>
              </PrimaryButton>
            </div>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <FormField label={lang === 'bn' ? 'সময়কাল' : 'Date Preset'}>
              <select
                value={preset}
                onChange={(e) => {
                  setPreset(e.target.value);
                  setPage(1);
                }}
                className={inputBaseClass}
              >
                <option value="today">{lang === 'bn' ? 'আজ' : 'Today'}</option>
                <option value="yesterday">{lang === 'bn' ? 'গতকাল' : 'Yesterday'}</option>
                <option value="this_week">{lang === 'bn' ? 'এই সপ্তাহ' : 'This Week'}</option>
                <option value="this_month">{lang === 'bn' ? 'এই মাস' : 'This Month'}</option>
                <option value="last_month">{lang === 'bn' ? 'গত মাস' : 'Last Month'}</option>
                <option value="this_year">{lang === 'bn' ? 'এই বছর' : 'This Year'}</option>
                <option value="custom">{lang === 'bn' ? 'কাস্টম তারিখ' : 'Custom Range'}</option>
              </select>
            </FormField>

            {preset === 'custom' && (
              <>
                <FormField label={lang === 'bn' ? 'শুরুর তারিখ' : 'Start Date'}>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    className={inputBaseClass}
                  />
                </FormField>
                <FormField label={lang === 'bn' ? 'শেষের তারিখ' : 'End Date'}>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    className={inputBaseClass}
                  />
                </FormField>
              </>
            )}

            {(category === 'sales' || category === 'customers') && (
              <FormField label={lang === 'bn' ? 'ক্রেতা' : 'Customer'}>
                <select
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setPage(1);
                  }}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'সকল ক্রেতা' : 'All Customers'}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone || c.code})
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            {(category === 'purchases' || category === 'suppliers') && (
              <FormField label={lang === 'bn' ? 'সরবরাহকারী' : 'Supplier'}>
                <select
                  value={supplierId}
                  onChange={(e) => {
                    setSupplierId(e.target.value);
                    setPage(1);
                  }}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'সকল সরবরাহকারী' : 'All Suppliers'}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.company_name}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            {category === 'inventory' && (
              <FormField label={lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}>
                <select
                  value={categoryFilterId}
                  onChange={(e) => {
                    setCategoryFilterId(e.target.value);
                    setPage(1);
                  }}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {lang === 'bn' ? cat.name_bn : cat.name_en || cat.name_bn}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            {category === 'cashbook' && (
              <FormField label={lang === 'bn' ? 'হিসাব / অ্যাকাউন্ট' : 'Account'}>
                <select
                  value={accountId}
                  onChange={(e) => {
                    setAccountId(e.target.value);
                    setPage(1);
                  }}
                  className={inputBaseClass}
                >
                  <option value="">{lang === 'bn' ? 'সকল হিসাব' : 'All Accounts'}</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {lang === 'bn' ? a.name_bn : a.name_en || a.name_bn}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            {(category === 'sales' || category === 'cashbook' || category === 'due-payment') && (
              <FormField label={lang === 'bn' ? 'পেমেন্ট পদ্ধতি' : 'Payment Method'}>
                <select
                  value={paymentMethod}
                  onChange={(e) => {
                    setPaymentMethod(e.target.value);
                    setPage(1);
                  }}
                  className={inputBaseClass}
                >
                  <option value="ALL">{lang === 'bn' ? 'সব পদ্ধতি' : 'All Methods'}</option>
                  <option value="CASH">Cash / নগদ</option>
                  <option value="BKASH">bKash / বিকাশ</option>
                  <option value="NAGAD">Nagad / নগদ</option>
                  <option value="ROCKET">Rocket / রকেট</option>
                  <option value="BANK">Bank / ব্যাংক</option>
                  <option value="CARD">Card / কার্ড</option>
                </select>
              </FormField>
            )}

            <FormField label={lang === 'bn' ? 'অনুসন্ধান' : 'Search'}>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => {
                    setSearchQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder={lang === 'bn' ? 'চালান/পণ্য/নাম...' : 'Invoice/product/name...'}
                  className={`${inputBaseClass} pl-8`}
                />
              </div>
            </FormField>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {lang === 'bn'
                ? 'সময় অঞ্চল: Asia/Dhaka (UTC+06:00) · এক্সপোর্টে বর্তমান পৃষ্ঠা নয়, ফিল্টারকৃত সকল রেকর্ড অন্তর্ভুক্ত হয়।'
                : 'Timezone: Asia/Dhaka (UTC+06:00) · XLSX & CSV exports include all matching filtered records.'}
            </span>
            <button
              type="button"
              onClick={loadReport}
              className="inline-flex items-center gap-1 font-medium text-[#0A7B9C] hover:underline cursor-pointer dark:text-[#1FBBE8]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
          </div>
        </SectionCard>
      </div>

      {error && <AlertBanner variant="error" message={error} onDismiss={() => setError(null)} />}

      {/* Printable Report Surface (preserves exact Bengali shaping offline) */}
      <div
        id="ots-printable-report"
        data-orientation={printOrientation}
        className="space-y-6"
      >
        {/* Print-only Business Branding Header */}
        <div className={`${showPrintPreview ? 'block' : 'hidden'} print:block rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900`}>
          <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <ShopLogo
                hasLogo={Boolean(authStatus?.has_logo)}
                logoVersion={logoVersion}
                size={42}
                alt={shopDisplay}
              />
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{shopDisplay}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {[profile.address, profile.phone].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500 dark:text-slate-400">
              <div className="font-semibold text-slate-900 dark:text-slate-100">{fullTitle}</div>
              <div className="font-mono tabular-nums">
                {data?.date_range.date_from} → {data?.date_range.date_to}
              </div>
              <div className="mt-0.5">
                {lang === 'bn' ? 'তৈরির সময়: ' : 'Generated: '}
                {formatDateTime(new Date().toISOString(), lang, nf)}
              </div>
            </div>
          </div>
          {showPrintPreview && (
            <div className="ots-no-print mt-3 flex justify-end">
              <SecondaryButton type="button" onClick={() => setShowPrintPreview(false)} className="text-xs">
                {lang === 'bn' ? 'প্রিন্ট প্রিভিউ বন্ধ করুন' : 'Close Print Header Preview'}
              </SecondaryButton>
            </div>
          )}
        </div>

        {/* Missing COGS Explicit Data Limitation Warning */}
        {data?.data_limitation_bn && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{lang === 'bn' ? data.data_limitation_bn : data.data_limitation_en}</span>
          </div>
        )}

        {/* Explicit notice (e.g. Expiry tracking unavailable) */}
        {data?.notice_bn && (
          <AlertBanner
            variant="info"
            message={lang === 'bn' ? data.notice_bn : (data.notice_en ?? '')}
          />
        )}

        {/* Statement Sign Explanation */}
        {data?.sign_explanation_bn && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            {lang === 'bn' ? data.sign_explanation_bn : data.sign_explanation_en}
          </div>
        )}

        {/* Summary KPI Strip */}
        {loading ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <>
            {summaryEntries.length > 0 && category !== 'profit-loss' && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {summaryEntries.map(([key, val]) => {
                  const [bn, en, fmt] = SUMMARY_LABELS[key];
                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'bn' ? bn : en}
                      </div>
                      <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                        {fmt === 'money'
                          ? formatMoneyPaisa(Number(val), nf)
                          : formatInteger(Number(val), nf)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Dedicated Profit & Loss Statement View (Strictly separates Cash Flow from Profitability) */}
            {category === 'profit-loss' && data?.summary && (
              <div className="grid gap-6 lg:grid-cols-2">
                <SectionCard
                  title={lang === 'bn' ? 'লাভ ও ক্ষতি বিবরণী (Accrual P&L)' : 'Profit & Loss Statement (Accrual)'}
                  subtitle={
                    lang === 'bn'
                      ? 'নিট বিক্রয় = মোট বিক্রয় − ছাড় − বিক্রয় ফেরত | মোট লাভ = নিট বিক্রয় − COGS | নিট লাভ = মোট লাভ + অন্যান্য আয় − ব্যয়'
                      : 'Net Sales = Gross − Discounts − Returns | Gross Profit = Net Sales − COGS | Net Profit = Gross + Other Income − Expenses'
                  }
                >
                  <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                    {[
                      { label: lang === 'bn' ? 'মোট বিক্রয় (ভ্যাট ব্যতীত)' : 'Gross Sales (excl. VAT)', val: Number(data.summary.gross_sales_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'ছাড় (−)' : 'Discounts (−)', val: -Number(data.summary.discounts_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'বিক্রয় ফেরত (−)' : 'Sales Returns (−)', val: -Number(data.summary.sales_returns_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'নিট বিক্রয় / রাজস্ব' : 'Net Sales / Revenue', val: Number(data.summary.net_sales_paisa ?? 0), bold: true },
                      { label: lang === 'bn' ? 'বিক্রীত পণ্যের ক্রয়মূল্য (COGS −)' : 'Cost of Goods Sold (COGS −)', val: -Number(data.summary.cogs_sold_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'ফেরতযোগ্য পণ্যের COGS (+)' : 'Returned Resellable COGS (+)', val: Number(data.summary.cogs_returned_resellable_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'মোট লাভ (Gross Profit)' : 'Gross Profit', val: Number(data.summary.gross_profit_paisa ?? 0), bold: true },
                      { label: lang === 'bn' ? 'অন্যান্য আয় (+)' : 'Other Income (+)', val: Number(data.summary.other_income_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'পরিচালন ব্যয় (−)' : 'Operating Expenses (−)', val: -Number(data.summary.operating_expenses_paisa ?? 0), bold: false },
                      { label: lang === 'bn' ? 'নিট লাভ বা ক্ষতি' : 'Net Profit / (Loss)', val: Number(data.summary.net_profit_paisa ?? 0), bold: true, highlight: true },
                    ].map((line) => (
                      <div
                        key={line.label}
                        className={`flex items-center justify-between py-2.5 ${line.highlight ? 'rounded-lg bg-slate-50 px-2 dark:bg-slate-800/60' : ''}`}
                      >
                        <span className={line.bold ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'}>
                          {line.label}
                        </span>
                        <span
                          className={`font-mono tabular-nums ${
                            line.bold ? 'font-bold' : 'font-medium'
                          } ${
                            line.highlight
                              ? line.val >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {formatMoneyPaisa(line.val, nf)}
                        </span>
                      </div>
                    ))}
                  </div>
                </SectionCard>

                <SectionCard
                  title={lang === 'bn' ? 'নগদ প্রবাহ বনাম মুনাফা' : 'Cash Flow vs Profitability'}
                  subtitle={
                    lang === 'bn'
                      ? 'ক্রেতার বাকি আদায় ও পণ্য ক্রয়ের নগদ খরচ মুনাফা থেকে আলাদা দেখানো হয়েছে।'
                      : 'Customer due collections and inventory purchase payments are shown separately from P&L.'
                  }
                >
                  <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                    {[
                      { label: lang === 'bn' ? 'ক্রেতা হতে নগদ আদায় (+)' : 'Customer Cash Collected (+)', val: Number(data.cash_flow?.customer_collections_paisa ?? 0) },
                      { label: lang === 'bn' ? 'সরবরাহকারী রিফান্ড (+)' : 'Supplier Refunds (+)', val: Number(data.cash_flow?.supplier_refunds_paisa ?? 0) },
                      { label: lang === 'bn' ? 'অন্যান্য নগদ আয় (+)' : 'Other Income Cash (+)', val: Number(data.cash_flow?.other_income_cash_paisa ?? 0) },
                      { label: lang === 'bn' ? 'ক্রেতাকে নগদ রিফান্ড (−)' : 'Customer Cash Refunds (−)', val: -Number(data.cash_flow?.customer_refunds_paisa ?? 0) },
                      { label: lang === 'bn' ? 'সরবরাহকারীকে পরিশোধ (−)' : 'Supplier Payments (−)', val: -Number(data.cash_flow?.supplier_payments_paisa ?? 0) },
                      { label: lang === 'bn' ? 'পরিচালন ব্যয় (−)' : 'Operating Expenses (−)', val: -Number(data.cash_flow?.operating_expenses_cash_paisa ?? 0) },
                      { label: lang === 'bn' ? 'নিট নগদ প্রবাহ' : 'Net Cash Movement', val: Number(data.cash_flow?.net_cash_movement_paisa ?? 0), bold: true },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between py-2.5">
                        <span className={row.bold ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'}>
                          {row.label}
                        </span>
                        <span className={`font-mono tabular-nums ${row.bold ? 'font-bold text-[#0A7B9C] dark:text-[#1FBBE8]' : 'text-slate-900 dark:text-slate-100'}`}>
                          {formatMoneyPaisa(row.val, nf)}
                        </span>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </div>
            )}

            {/* Report Data Table */}
            {category !== 'profit-loss' && (
              <SectionCard
                title={fullTitle}
                subtitle={`${data?.date_range.date_from ?? ''} → ${data?.date_range.date_to ?? ''} · ${formatInteger(data?.pagination?.total ?? 0, nf)} ${lang === 'bn' ? 'টি রেকর্ড' : 'records'}`}
              >
                {(category === 'customers' || category === 'suppliers') && subType === 'statement' && !(customerId || supplierId) ? (
                  <EmptyState
                    title={lang === 'bn' ? 'অ্যাকাউন্ট স্টেটমেন্ট দেখতে একজন পক্ষ নির্বাচন করুন' : 'Select a party to view Account Statement'}
                    description={
                      lang === 'bn'
                        ? 'উপরের ফিল্টার থেকে নির্দিষ্ট ক্রেতা বা সরবরাহকারী নির্বাচন করলে প্রারম্ভিক জের, ডেবিট, ক্রেডিট ও চলতি জের প্রদর্শিত হবে।'
                        : 'Choose a customer or supplier above to compute opening balance, running ledger, and closing balance.'
                    }
                  />
                ) : tableRows.length === 0 ? (
                  <EmptyState
                    title={lang === 'bn' ? 'নির্বাচিত ফিল্টারে কোনো তথ্য পাওয়া যায়নি' : 'No records found for this filter'}
                    description={
                      lang === 'bn'
                        ? 'তারিখের সীমা পরিবর্তন করুন অথবা অন্য কোনো ফিল্টার দিয়ে চেষ্টা করুন।'
                        : 'Try adjusting the date range or resetting the filters.'
                    }
                  />
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
                            {visibleCols.map((col) => {
                              const [bn, en] = COL_LABELS[col] ?? [col, col];
                              const isNum = col.endsWith('_paisa') || col.endsWith('_milli') || col.endsWith('_count') || col === 'days_since_last_sale';
                              return (
                                <th key={col} className={`whitespace-nowrap px-3 py-2.5 ${isNum ? 'text-right' : ''}`}>
                                  {lang === 'bn' ? bn : en}
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {tableRows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                              {visibleCols.map((col) => {
                                const isNum = col.endsWith('_paisa') || col.endsWith('_milli') || col.endsWith('_count') || col === 'days_since_last_sale';
                                return (
                                  <td
                                    key={col}
                                    className={`px-3 py-2.5 ${
                                      isNum
                                        ? 'whitespace-nowrap text-right font-mono tabular-nums text-slate-900 dark:text-slate-100'
                                        : 'text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {formatCell(col, row)}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Server-side Pagination */}
                    {data?.pagination && data.pagination.total_pages > 1 && (
                      <div className="ots-no-print mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                        <span className="font-mono tabular-nums">
                          {lang === 'bn'
                            ? `পৃষ্ঠা ${formatInteger(data.pagination.page, nf)} / ${formatInteger(data.pagination.total_pages, nf)}`
                            : `Page ${data.pagination.page} of ${data.pagination.total_pages}`}
                        </span>
                        <div className="flex gap-2">
                          <SecondaryButton
                            type="button"
                            disabled={page <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            <span>{lang === 'bn' ? 'পূর্ববর্তী' : 'Prev'}</span>
                          </SecondaryButton>
                          <SecondaryButton
                            type="button"
                            disabled={page >= data.pagination.total_pages}
                            onClick={() => setPage((p) => p + 1)}
                            className="px-2.5 py-1.5 text-xs"
                          >
                            <span>{lang === 'bn' ? 'পরবর্তী' : 'Next'}</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </SecondaryButton>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </SectionCard>
            )}
          </>
        )}

        {/* Print Footer */}
        <div className="hidden print:flex items-center justify-between border-t border-slate-300 pt-3 text-[10px] text-slate-500">
          <span>{shopDisplay} · OTS Business Desk (Offline Report)</span>
          <span>অর্গানিক ট্রাফিক সলিউশন বিডি</span>
        </div>
      </div>
    </div>
  );
}
