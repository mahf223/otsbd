import type { BusinessProfile } from './app';

export type SaleStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type PaymentMethod = 'CASH' | 'BANK' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'CARD' | 'OTHER';
export type DiscountType = 'FIXED' | 'PERCENT';
export type TaxMode = 'EXCLUSIVE' | 'INCLUSIVE';
export type PaperFormat = 'A4' | '80MM' | '58MM';

export interface PosVariant {
  id: number;
  product_id: number;
  variant_name: string;
  sku: string;
  barcode: string | null;
  purchase_price_override_paisa: number | null;
  sale_price_override_paisa: number | null;
  stock_qty_milli: number;
}

export interface PosCatalogProduct {
  id: number;
  sku: string;
  barcode: string | null;
  name_bn: string;
  name_en: string;
  brand: string;
  category_id: number | null;
  sale_price_paisa: number;
  purchase_price_paisa: number;
  wholesale_price_paisa: number | null;
  stock_qty_milli: number;
  low_stock_alert_milli: number;
  image_path: string | null;
  unit_symbol_bn: string;
  unit_symbol_en: string;
  allow_fraction: number;
  variants: PosVariant[];
}

export interface SaleRow {
  id: number;
  invoice_no: string;
  idempotency_key: string;
  customer_id: number | null;
  customer_name_snapshot: string;
  customer_phone_snapshot: string;
  customer_address_snapshot: string;
  status: SaleStatus;
  subtotal_paisa: number;
  item_discount_paisa: number;
  overall_discount_paisa: number;
  overall_discount_type: DiscountType;
  overall_discount_value: number;
  discount_paisa: number;
  tax_rate_bps: number;
  tax_mode: TaxMode;
  vat_paisa: number;
  additional_charges_paisa: number;
  total_paisa: number;
  paid_paisa: number;
  due_paisa: number;
  payment_status: PaymentStatus;
  notes: string;
  sold_at: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string;
  created_at: string;
  updated_at: string;
  item_count?: number;
}

export interface SaleItemRow {
  id: number;
  sale_id: number;
  product_id: number;
  variant_id: number | null;
  product_name_snapshot: string;
  sku_snapshot: string;
  unit_name_snapshot: string;
  unit_symbol_snapshot: string;
  variant_name_snapshot: string;
  quantity_milli: number;
  unit_price_paisa: number;
  unit_cost_snapshot_paisa: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_paisa: number;
  tax_paisa: number;
  line_total_paisa: number;
}

export interface SalePaymentRow {
  id: number;
  payment_no: string;
  idempotency_key: string;
  direction: 'IN' | 'OUT';
  party_type: string;
  customer_id: number | null;
  sale_id: number | null;
  method: PaymentMethod;
  amount_paisa: number;
  reference_note: string;
  is_reversal: number;
  reversal_of_payment_id: number | null;
  is_reversed: number;
  paid_at: string;
  created_at: string;
}

export interface SaleStockMovementRow {
  id: number;
  product_id: number;
  variant_id: number | null;
  variant_name: string | null;
  movement_type: string;
  reference_type: string;
  reference_id: string;
  quantity_delta_milli: number;
  balance_after_milli: number;
  note: string;
  created_at: string;
}

export interface SaleDetail {
  sale: SaleRow;
  items: SaleItemRow[];
  payments: SalePaymentRow[];
  stock_movements: SaleStockMovementRow[];
  business: BusinessProfile;
}

export interface SalesListResult {
  items: SaleRow[];
  total: number;
  totals: {
    total_sales_paisa: number;
    total_paid_paisa: number;
    total_due_paisa: number;
  };
  page: number;
  limit: number;
  total_pages: number;
}

export interface BillingSettings {
  tax_enabled: number;
  tax_rate_bps: number;
  tax_mode: TaxMode;
  tax_label: string;
  allow_price_edit_pos: number;
  allow_negative_stock: number;
  allow_credit_sales: number;
  invoice_paper_format: PaperFormat;
  invoice_terms_bn: string;
  invoice_terms_en: string;
  owner_name: string;
}

export interface CartItem {
  key: string;
  product_id: number;
  variant_id: number | null;
  name_bn: string;
  name_en: string;
  variant_name: string;
  sku: string;
  unit_symbol_bn: string;
  unit_symbol_en: string;
  allow_fraction: number;
  available_stock_milli: number;
  quantity_milli: number;
  unit_price_paisa: number;
  discount_type: DiscountType;
  discount_value: number;
}
