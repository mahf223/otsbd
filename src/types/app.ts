export type Language = 'bn' | 'en';
export type NumeralFormat = 'bn' | 'en';
export type ThemeMode = 'light' | 'dark';
export type BusinessType = 'RETAIL' | 'WHOLESALE' | 'RETAIL_WHOLESALE';

export type DocType =
  | 'SALE'
  | 'PURCHASE'
  | 'SALE_RETURN'
  | 'PURCHASE_RETURN'
  | 'PAYMENT_IN'
  | 'PAYMENT_OUT'
  | 'INCOME'
  | 'EXPENSE'
  | 'ADJUSTMENT'
  | 'EXCHANGE'
  | 'TRANSFER';

export type NavModuleId =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'customers'
  | 'suppliers'
  | 'purchases'
  | 'pos'
  | 'invoices'
  | 'inventory'
  | 'payments'
  | 'cashbook'
  | 'returns'
  | 'reports'
  | 'analytics'
  | 'settings'
  | 'backup'
  | 'users'
  | 'roles'
  | 'audit'
  | 'system_settings';

export interface BusinessProfile {
  id: number;
  shop_name_bn: string;
  shop_name_en: string;
  tagline: string;
  business_type: BusinessType;
  owner_name: string;
  phone: string;
  email: string;
  address: string;
  district: string;
  trade_license: string;
  bin_number: string;
  default_language: Language;
  numeral_format: NumeralFormat;
  theme: ThemeMode;
  currency_code: 'BDT';
  currency_symbol: '৳';
  fiscal_year_start_month: number;
  invoice_prefix: string;
  purchase_prefix: string;
  sale_return_prefix: string;
  purchase_return_prefix: string;
  receipt_footer_bn: string;
  receipt_footer_en: string;
  low_stock_default_milli: number;
  tax_enabled?: number;
  tax_rate_bps?: number;
  tax_mode?: 'EXCLUSIVE' | 'INCLUSIVE';
  tax_label?: string;
  allow_price_edit_pos?: number;
  allow_negative_stock?: number;
  allow_credit_sales?: number;
  invoice_paper_format?: 'A4' | '80MM' | '58MM';
  invoice_terms_bn?: string;
  invoice_terms_en?: string;
  setup_completed: number;
  setup_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentSequence {
  doc_type: DocType;
  prefix: string;
  current_number: number;
  padding: number;
  include_year: number;
  updated_at: string;
  next_preview: string;
}

export interface AuditLogRow {
  id: number;
  entity_type: string;
  entity_id: string;
  action: string;
  summary_bn: string;
  summary_en: string;
  before_json: string | null;
  after_json: string | null;
  actor_name: string;
  created_at: string;
}

export interface BackupRecord {
  id: number;
  file_name: string;
  file_size_bytes: number;
  schema_version: number;
  integrity_status: string;
  note: string;
  created_at: string;
  exists_on_disk: boolean;
}

export interface DashboardSummary {
  profile: BusinessProfile;
  metrics: {
    today_sales_paisa: number;
    today_invoice_count: number;
    total_products: number;
    active_products: number;
    low_stock_products: number;
    total_categories: number;
    total_customers: number;
    active_customers: number;
    total_suppliers: number;
    active_suppliers: number;
    total_receivables_paisa: number;
    total_payables_paisa: number;
    total_units: number;
    total_cashbook_categories: number;
    total_audit_logs: number;
    total_backups: number;
  };
  database: {
    engine: string;
    schema_version: number;
    migrations_count: number;
    file_size_bytes: number;
    last_backup_at: string | null;
  };
  sequences: DocumentSequence[];
  recent_audit: AuditLogRow[];
  recent_products: Array<{
    id: number;
    sku: string;
    name_bn: string;
    name_en: string;
    sale_price_paisa: number;
    stock_qty_milli: number;
    low_stock_alert_milli: number;
    unit_symbol_bn: string;
    unit_symbol_en: string;
  }>;
  recent_customers: Array<{
    id: number;
    code: string;
    name: string;
    phone: string;
    customer_type: string;
    opening_balance_paisa: number;
    current_balance_paisa: number;
    created_at: string;
  }>;
  sales?: {
    today: {
      today_sales_paisa: number;
      today_paid_paisa: number;
      today_collected_payments_paisa?: number;
      today_due_paisa: number;
      today_invoice_count: number;
    };
    month?: {
      month_sales_paisa: number;
      month_collected_payments_paisa: number;
      month_invoice_count: number;
    };
    counts: {
      total_posted_invoices: number;
      paid_invoices: number;
      partial_invoices: number;
      unpaid_invoices: number;
    };
    recent_sales: Array<{
      id: number;
      invoice_no: string;
      customer_name_snapshot: string;
      status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
      payment_status: 'UNPAID' | 'PARTIAL' | 'PAID';
      total_paisa: number;
      paid_paisa: number;
      due_paisa: number;
      sold_at: string;
    }>;
    recent_invoices?: Array<{
      id: number;
      invoice_no: string;
      customer_name_snapshot: string;
      status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
      payment_status: 'UNPAID' | 'PARTIAL' | 'PAID';
      total_paisa: number;
      paid_paisa: number;
      due_paisa: number;
      sold_at: string;
    }>;
    monthly_series: Array<{
      month: string;
      sales_paisa: number;
      paid_paisa: number;
    }>;
  };
  phase4?: {
    inventory: {
      total_stock_value_paisa: number;
      total_retail_value_paisa: number;
      low_stock_count: number;
      out_of_stock_count: number;
      active_products_count: number;
    };
    financial: {
      today_income_paisa: number;
      today_expense_paisa: number;
      today_cash_in_paisa: number;
      today_cash_out_paisa: number;
      today_returns_paisa: number;
      today_returns_count: number;
      total_cash_balance_paisa: number;
      month_gross_profit_paisa: number;
      month_net_profit_paisa: number;
      month_expenses_paisa: number;
      month_other_income_paisa: number;
    };
    charts: {
      daily_sales: Array<{ date: string; sales_paisa: number }>;
      monthly_income_expense: Array<{ month: string; income_paisa: number; expense_paisa: number }>;
      expense_by_category: Array<{ name_bn: string; name_en: string; amount_paisa: number }>;
      stock_movements: Array<{ movement_type: string; in_milli: number; out_milli: number }>;
    };
  };
}

export interface IntegrityReport {
  checked_at: string;
  integrity_ok: boolean;
  integrity_messages: string[];
  foreign_keys_enabled: boolean;
  foreign_key_violations: number;
  journal_mode: string;
  synchronous_mode: string;
  db_file_name: string;
  db_size_bytes: number;
  money_storage: string;
  quantity_storage: string;
  offline_only: boolean;
  migrations: Array<{ version: number; name: string; applied_at: string }>;
  triggers: Array<{ name: string; tbl_name: string }>;
  table_counts: Array<{ table: string; rows: number }>;
}

export interface ApiErrorPayload {
  code: string;
  message_bn: string;
  message_en: string;
  details?: Record<string, string[]>;
}

export interface SetupWizardPayload {
  shop_name_bn: string;
  shop_name_en: string;
  tagline: string;
  business_type: BusinessType;
  owner_name: string;
  phone: string;
  email: string;
  address: string;
  district: string;
  trade_license: string;
  bin_number: string;
  default_language: Language;
  numeral_format: NumeralFormat;
  theme: ThemeMode;
  fiscal_year_start_month: number;
  invoice_prefix: string;
  purchase_prefix: string;
  sale_return_prefix: string;
  purchase_return_prefix: string;
  receipt_footer_bn: string;
  receipt_footer_en: string;
  low_stock_default_milli: number;
}
