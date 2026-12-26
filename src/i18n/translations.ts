import type { DocType, Language, NavModuleId, NumeralFormat } from '../types/app';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toLocalDigits(value: string | number, numeralFormat: NumeralFormat): string {
  const str = String(value);
  if (numeralFormat === 'en') {
    return str;
  }
  return str.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)]);
}

export function formatInteger(value: number, numeralFormat: NumeralFormat): string {
  const safe = Number.isFinite(value) ? Math.trunc(value) : 0;
  const formatted = safe.toLocaleString('en-IN');
  return toLocalDigits(formatted, numeralFormat);
}

/**
 * Formats an integer paisa value into BDT (৳) with Bangladeshi/Indian grouping.
 * Money is NEVER stored or computed as floating-point values.
 */
export function formatMoneyPaisa(paisa: number, numeralFormat: NumeralFormat): string {
  const safePaisa = Number.isFinite(paisa) ? Math.trunc(paisa) : 0;
  const negative = safePaisa < 0;
  const absPaisa = Math.abs(safePaisa);
  const takaPart = Math.trunc(absPaisa / 100);
  const paisaPart = String(absPaisa % 100).padStart(2, '0');
  const formattedTaka = takaPart.toLocaleString('en-IN');
  const raw = `${negative ? '-' : ''}৳${formattedTaka}.${paisaPart}`;
  return toLocalDigits(raw, numeralFormat);
}

export function formatBytes(bytes: number, numeralFormat: NumeralFormat): string {
  if (bytes < 1024) {
    return `${toLocalDigits(bytes, numeralFormat)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${toLocalDigits((bytes / 1024).toFixed(1), numeralFormat)} KB`;
  }
  return `${toLocalDigits((bytes / (1024 * 1024)).toFixed(2), numeralFormat)} MB`;
}

export function formatDateTime(iso: string | null, lang: Language, numeralFormat: NumeralFormat): string {
  if (!iso) {
    return lang === 'bn' ? 'এখনও হয়নি' : 'Not yet';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const formatted = date.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  return numeralFormat === 'en'
    ? formatted.replace(/[০-৯]/g, (d) => String(BENGALI_DIGITS.indexOf(d)))
    : toLocalDigits(formatted, 'bn');
}

export interface ModuleDefinition {
  id: NavModuleId;
  group: 'overview' | 'catalog' | 'transactions' | 'accounts' | 'system';
  labelBn: string;
  labelEn: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
  shortcut?: string;
  requiredPermission?: string | string[];
  descriptionBn: string;
  descriptionEn: string;
  preparedTables: string[];
}

export const APP_MODULES: ModuleDefinition[] = [
  {
    id: 'dashboard',
    group: 'overview',
    labelBn: 'ড্যাশবোর্ড',
    labelEn: 'Dashboard',
    phase: 1,
    shortcut: 'Alt+1',
    descriptionBn: 'ব্যবসার সারসংক্ষেপ, ডাটাবেস অবস্থা ও দ্রুত কার্যক্রম।',
    descriptionEn: 'Business overview, local database status, and quick actions.',
    preparedTables: ['business_profile', 'document_sequences', 'audit_logs'],
  },
  {
    id: 'products',
    group: 'catalog',
    labelBn: 'পণ্য ব্যবস্থাপনা',
    labelEn: 'Products',
    phase: 2,
    descriptionBn: 'বারকোড, SKU, ক্রয়/বিক্রয় মূল্য (পয়সায়) ও স্টক অ্যালার্টসহ পূর্ণাঙ্গ পণ্য তালিকা।',
    descriptionEn: 'Complete product catalog with barcode, SKU, integer-paisa pricing, and stock alerts.',
    preparedTables: ['products', 'units', 'categories'],
  },
  {
    id: 'categories',
    group: 'catalog',
    labelBn: 'ক্যাটাগরি ও একক',
    labelEn: 'Categories',
    phase: 2,
    descriptionBn: 'পণ্যের শ্রেণিবিন্যাস, উপ-ক্যাটাগরি ও পরিমাপক একক ব্যবস্থাপনা।',
    descriptionEn: 'Product classification, sub-categories, and measurement units.',
    preparedTables: ['categories', 'units'],
  },
  {
    id: 'customers',
    group: 'catalog',
    labelBn: 'ক্রেতা তালিকা',
    labelEn: 'Customers',
    phase: 2,
    descriptionBn: 'ক্রেতার প্রোফাইল, ক্রেডিট সীমা, প্রারম্ভিক জের ও বাকি হিসাব।',
    descriptionEn: 'Customer profiles, credit limits, opening balances, and due tracking.',
    preparedTables: ['customers'],
  },
  {
    id: 'suppliers',
    group: 'catalog',
    labelBn: 'সরবরাহকারী তালিকা',
    labelEn: 'Suppliers',
    phase: 2,
    descriptionBn: 'পাইকারি সরবরাহকারীর তথ্য, যোগাযোগ ও প্রদেয় বাকি হিসাব।',
    descriptionEn: 'Supplier directory, contact details, and payable balances.',
    preparedTables: ['suppliers'],
  },
  {
    id: 'purchases',
    group: 'transactions',
    labelBn: 'ক্রয় ব্যবস্থাপনা',
    labelEn: 'Purchases',
    phase: 3,
    descriptionBn: 'খসড়া ও নিশ্চিত ক্রয় চালান, একবারে স্টক আপডেট এবং আইডেম্পোটেন্সি সুরক্ষা।',
    descriptionEn: 'Draft and confirmed purchase orders with transactional single-apply stock updates.',
    preparedTables: ['purchases', 'purchase_items', 'stock_movements'],
  },
  {
    id: 'pos',
    group: 'transactions',
    labelBn: 'বিক্রয় ও পিওএস',
    labelEn: 'Sales & POS',
    phase: 3,
    descriptionBn: 'দ্রুত বারকোড সেল, আংশিক পেমেন্ট, ছাড়, ভ্যাট ও হিস্টরিক্যাল মূল্য সংরক্ষণ।',
    descriptionEn: 'Fast barcode POS checkout, partial payments, discounts, VAT, and frozen price snapshots.',
    preparedTables: ['sales', 'sale_items', 'payments', 'stock_movements'],
  },
  {
    id: 'invoices',
    group: 'transactions',
    labelBn: 'চালান ও রসিদ',
    labelEn: 'Invoices',
    phase: 3,
    descriptionBn: 'সার্চযোগ্য চালান তালিকা, PDF ইনভয়েস/রসিদ প্রিন্ট ও অপরিবর্তনীয় নথি সংরক্ষণ।',
    descriptionEn: 'Searchable invoice registry, local PDF printing, and immutable posted records.',
    preparedTables: ['sales', 'sale_items'],
  },
  {
    id: 'inventory',
    group: 'accounts',
    labelBn: 'ইনভেন্টরি ও স্টক',
    labelEn: 'Inventory',
    phase: 4,
    descriptionBn: 'স্টক মুভমেন্ট লেজার, লো-স্টক সতর্কতা ও নিরাপদ স্টক সমন্বয়।',
    descriptionEn: 'Append-only stock movement ledger, low-stock alerts, and controlled adjustments.',
    preparedTables: ['stock_movements', 'products'],
  },
  {
    id: 'payments',
    group: 'accounts',
    labelBn: 'পেমেন্ট ও বাকি',
    labelEn: 'Payments & Dues',
    phase: 4,
    descriptionBn: 'নগদ, বিকাশ, নগদ, রকেট ও ব্যাংক পেমেন্ট গ্রহণ/প্রদান ও বাকি সমন্বয়।',
    descriptionEn: 'Cash, bKash, Nagad, Rocket, and bank payment collections and due settlements.',
    preparedTables: ['payments', 'customers', 'suppliers'],
  },
  {
    id: 'returns',
    group: 'accounts',
    labelBn: 'বিক্রয় ও ক্রয় ফেরত',
    labelEn: 'Returns',
    phase: 4,
    descriptionBn: 'মূল চালানের বিপরীতে স্টক ও আর্থিক ব্যালেন্স সঠিকভাবে বিপরীতকরণ।',
    descriptionEn: 'Sales and purchase returns that accurately reverse inventory and financial balances.',
    preparedTables: ['returns', 'return_items', 'stock_movements'],
  },
  {
    id: 'cashbook',
    group: 'accounts',
    labelBn: 'আয় ও ব্যয়',
    labelEn: 'Income & Expense',
    phase: 5,
    descriptionBn: 'দোকান ভাড়া, বিদ্যুৎ বিল, বেতন ও দৈনন্দিন খরচের ক্যাশবুক।',
    descriptionEn: 'Cashbook for shop rent, utilities, salaries, and miscellaneous income/expenses.',
    preparedTables: ['cashbook_categories', 'cashbook_entries'],
  },
  {
    id: 'reports',
    group: 'accounts',
    labelBn: 'রিপোর্ট সেন্টার',
    labelEn: 'Reports Center',
    phase: 5,
    descriptionBn: 'বিক্রয়, ক্রয়, স্টক, লাভ-ক্ষতি, ক্রেতা/সরবরাহকারী স্টেটমেন্ট, ক্যাশবুক ও অফলাইন PDF/XLSX/CSV এক্সপোর্ট।',
    descriptionEn: 'Sales, purchase, inventory, P&L, party statements, cash book, and offline PDF/XLSX/CSV export.',
    preparedTables: ['sales', 'purchases', 'cashbook_entries', 'payments', 'returns'],
  },
  {
    id: 'analytics',
    group: 'accounts',
    labelBn: 'ব্যবসার বিশ্লেষণ',
    labelEn: 'Business Analytics',
    phase: 5,
    descriptionBn: 'বিক্রয় প্রবণতা, আয় বনাম ব্যয়, লাভের গ্রাফ ও ইনভেন্টরি অবস্থার ইন্টারঅ্যাক্টিভ চার্ট বিশ্লেষণ।',
    descriptionEn: 'Interactive offline charts for sales trend, revenue vs expense, profit, and inventory breakdown.',
    preparedTables: ['sales', 'cashbook_entries', 'products', 'payments'],
  },
  {
    id: 'settings',
    group: 'system',
    labelBn: 'ব্যবসার সেটিংস',
    labelEn: 'Business Settings',
    phase: 1,
    shortcut: 'Alt+S',
    descriptionBn: 'দোকানের তথ্য, ভাষা, সংখ্যা ফরম্যাট, থিম ও ডকুমেন্ট নম্বর সিরিজ পরিচালনা।',
    descriptionEn: 'Configure business profile, language, numeral format, theme, and document numbering.',
    preparedTables: ['business_profile', 'document_sequences', 'audit_logs'],
  },
  {
    id: 'backup',
    group: 'system',
    labelBn: 'ব্যাকআপ ও রিস্টোর',
    labelEn: 'Backup & Restore',
    phase: 5,
    shortcut: 'Alt+B',
    requiredPermission: ['backup.create', 'backup.restore'],
    descriptionBn: 'SQLite অখণ্ডতা যাচাই, মাইগ্রেশন তালিকা, অডিট ইতিহাস ও স্থানীয় ব্যাকআপ।',
    descriptionEn: 'SQLite integrity verification, migration status, audit history, and local backups.',
    preparedTables: ['schema_migrations', 'backup_history', 'audit_logs'],
  },
  {
    id: 'users',
    group: 'system',
    labelBn: 'ব্যবহারকারী ব্যবস্থাপনা',
    labelEn: 'User Management',
    phase: 6,
    requiredPermission: 'users.manage',
    descriptionBn: 'ব্যবহারকারী তৈরি, রোল নির্ধারণ, পাসওয়ার্ড রিসেট, অ্যাকাউন্ট লক/আনলক ও কার্যক্রম ইতিহাস।',
    descriptionEn: 'Manage local users, roles, password resets, account lock/unlock, and activity history.',
    preparedTables: ['users', 'sessions', 'roles'],
  },
  {
    id: 'roles',
    group: 'system',
    labelBn: 'রোল ব্যবস্থাপনা',
    labelEn: 'Role Management',
    phase: 6,
    requiredPermission: 'roles.manage',
    descriptionBn: '৬টি সিস্টেম রোল ও কাস্টম রোলের জন্য সূক্ষ্ম অনুমতি ম্যাট্রিক্স পরিচালনা।',
    descriptionEn: 'Manage system and custom roles with a granular permission matrix.',
    preparedTables: ['roles', 'permissions', 'role_permissions'],
  },
  {
    id: 'audit',
    group: 'system',
    labelBn: 'কার্যক্রম লগ',
    labelEn: 'Audit Logs',
    phase: 6,
    requiredPermission: 'audit.view',
    descriptionBn: 'গুরুত্বপূর্ণ কার্যক্রম, নিরাপত্তা ঘটনা ও ফিল্টারযোগ্য অডিট ইতিহাস।',
    descriptionEn: 'Immutable-style audit history and security events with filtering and CSV export.',
    preparedTables: ['audit_logs', 'security_events'],
  },
  {
    id: 'system_settings',
    group: 'system',
    labelBn: 'সিস্টেম সেটিংস',
    labelEn: 'System Settings',
    phase: 6,
    requiredPermission: ['settings.view', 'settings.security'],
    descriptionBn: 'নিরাপত্তা নীতি, সেশন অটো-লক, লোগো, রিকভারি কোড ও ব্যক্তিগত পছন্দসমূহ।',
    descriptionEn: 'Security policy, session auto-lock, logo upload, recovery codes, and user preferences.',
    preparedTables: ['system_settings', 'user_preferences', 'recovery_codes'],
  },
];

export const NAV_GROUP_LABELS: Record<
  ModuleDefinition['group'],
  { bn: string; en: string }
> = {
  overview: { bn: 'প্রধান', en: 'Overview' },
  catalog: { bn: 'পণ্য ও পক্ষসমূহ', en: 'Catalog & Parties' },
  transactions: { bn: 'লেনদেন', en: 'Transactions' },
  accounts: { bn: 'হিসাব ও রিপোর্ট', en: 'Accounts & Reports' },
  system: { bn: 'সিস্টেম', en: 'System' },
};

export const DOC_TYPE_LABELS: Record<DocType, { bn: string; en: string }> = {
  SALE: { bn: 'বিক্রয় চালান', en: 'Sales Invoice' },
  PURCHASE: { bn: 'ক্রয় চালান', en: 'Purchase Order' },
  SALE_RETURN: { bn: 'বিক্রয় ফেরত', en: 'Sales Return' },
  PURCHASE_RETURN: { bn: 'ক্রয় ফেরত', en: 'Purchase Return' },
  PAYMENT_IN: { bn: 'টাকা গ্রহণ রসিদ', en: 'Payment Receipt (In)' },
  PAYMENT_OUT: { bn: 'টাকা প্রদান রসিদ', en: 'Payment Voucher (Out)' },
  INCOME: { bn: 'আয় ভাউচার', en: 'Income Voucher' },
  EXPENSE: { bn: 'ব্যয় ভাউচার', en: 'Expense Voucher' },
  ADJUSTMENT: { bn: 'স্টক সমন্বয়', en: 'Stock Adjustment' },
  EXCHANGE: { bn: 'পণ্য বিনিময়', en: 'Product Exchange' },
  TRANSFER: { bn: 'হিসাব স্থানান্তর', en: 'Account Transfer' },
};

export const BD_DISTRICTS = [
  'ঢাকা',
  'চট্টগ্রাম',
  'রাজশাহী',
  'খুলনা',
  'বরিশাল',
  'সিলেট',
  'রংপুর',
  'ময়মনসিংহ',
  'গাজীপুর',
  'নারায়ণগঞ্জ',
  'কুমিল্লা',
  'নোয়াখালী',
  'বগুড়া',
  'যশোর',
  'দিনাজপুর',
  'কক্সবাজার',
  'ফরিদপুর',
  'টাঙ্গাইল',
  'পাবনা',
  'নরসিংদী',
];

export const MONTHS_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const BUSINESS_TYPE_LABELS: Record<
  'RETAIL' | 'WHOLESALE' | 'RETAIL_WHOLESALE',
  { bn: string; en: string }
> = {
  RETAIL: { bn: 'খুচরা ব্যবসা', en: 'Retail Business' },
  WHOLESALE: { bn: 'পাইকারি ব্যবসা', en: 'Wholesale Business' },
  RETAIL_WHOLESALE: { bn: 'খুচরা ও পাইকারি', en: 'Retail & Wholesale' },
};
