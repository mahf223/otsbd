export interface UnitRow {
  id: number;
  name_bn: string;
  name_en: string;
  symbol_bn: string;
  symbol_en: string;
  allow_fraction: number;
  is_active: number;
  product_count: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryRow {
  id: number;
  name_bn: string;
  name_en: string;
  parent_id: number | null;
  parent_name_bn: string | null;
  parent_name_en: string | null;
  description: string;
  is_active: number;
  product_count: number;
  child_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProductRow {
  id: number;
  sku: string;
  barcode: string | null;
  name_bn: string;
  name_en: string;
  category_id: number | null;
  category_name_bn: string | null;
  category_name_en: string | null;
  brand: string;
  unit_id: number;
  unit_name_bn: string;
  unit_name_en: string;
  unit_symbol_bn: string;
  unit_symbol_en: string;
  purchase_price_paisa: number;
  sale_price_paisa: number;
  wholesale_price_paisa: number;
  opening_stock_milli: number;
  stock_qty_milli: number;
  low_stock_alert_milli: number;
  vat_rate_bps: number;
  image_path: string;
  notes: string;
  is_active: number;
  variant_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ProductVariantRow {
  id: number;
  product_id: number;
  variant_name: string;
  sku: string;
  barcode: string | null;
  purchase_price_override_paisa: number | null;
  sale_price_override_paisa: number | null;
  opening_stock_milli: number;
  stock_qty_milli: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface StockMovementRow {
  id: number;
  idempotency_key: string;
  product_id: number;
  variant_id: number | null;
  variant_name?: string | null;
  movement_type: string;
  reference_type: string;
  reference_id: string;
  quantity_delta_milli: number;
  balance_after_milli: number;
  note: string;
  created_at: string;
}

export interface ProductDetail {
  product: ProductRow;
  variants: ProductVariantRow[];
  stock_movements: StockMovementRow[];
}

export type CustomerType = 'REGULAR' | 'WHOLESALE' | 'RETAIL' | 'OTHER';

export interface CustomerRow {
  id: number;
  code: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  customer_type: CustomerType;
  opening_balance_paisa: number;
  current_balance_paisa: number;
  credit_limit_paisa: number;
  is_active: number;
  notes: string;
  total_purchases_paisa?: number;
  total_payments_paisa?: number;
  transaction_due_paisa?: number;
  created_at: string;
  updated_at: string;
}

export interface CustomerProfileData {
  customer: CustomerRow;
  summary: {
    opening_balance_paisa: number;
    total_purchases_paisa: number;
    total_payments_paisa: number;
    transaction_due_paisa: number;
    total_outstanding_paisa: number;
  };
  purchases: Array<{
    id: number;
    invoice_no: string;
    status: string;
    total_paisa: number;
    paid_paisa: number;
    due_paisa: number;
    sold_at: string;
  }>;
  payments: Array<{
    id: number;
    payment_no: string;
    method: string;
    amount_paisa: number;
    reference_note: string;
    paid_at: string;
  }>;
  activity: Array<{
    id: number;
    action: string;
    summary_bn: string;
    summary_en: string;
    actor_name: string;
    created_at: string;
  }>;
}

export interface SupplierRow {
  id: number;
  code: string;
  company_name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  opening_balance_paisa: number;
  current_balance_paisa: number;
  is_active: number;
  notes: string;
  total_purchases_paisa?: number;
  total_payments_paisa?: number;
  transaction_payable_paisa?: number;
  created_at: string;
  updated_at: string;
}

export interface SupplierProfileData {
  supplier: SupplierRow;
  summary: {
    opening_balance_paisa: number;
    total_purchases_paisa: number;
    total_payments_paisa: number;
    transaction_payable_paisa: number;
    total_payable_paisa: number;
  };
  purchases: Array<{
    id: number;
    purchase_no: string;
    supplier_invoice_no: string;
    status: string;
    total_paisa: number;
    paid_paisa: number;
    due_paisa: number;
    purchased_at: string;
  }>;
  payments: Array<{
    id: number;
    payment_no: string;
    method: string;
    amount_paisa: number;
    reference_note: string;
    paid_at: string;
  }>;
  activity: Array<{
    id: number;
    action: string;
    summary_bn: string;
    summary_en: string;
    actor_name: string;
    created_at: string;
  }>;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface CsvPreviewResult {
  total_rows: number;
  valid_count: number;
  duplicate_count: number;
  error_count: number;
  rows: Array<{
    row_number: number;
    status: 'valid' | 'duplicate' | 'error';
    message: string;
    data: Record<string, string | number | null>;
  }>;
}

export interface CsvImportResult {
  imported_count: number;
  skipped_duplicates: number;
  error_count: number;
}
