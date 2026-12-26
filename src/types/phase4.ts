export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'OVERSTOCK' | 'INACTIVE';
export type ReturnCondition = 'RESELLABLE' | 'DAMAGED' | 'EXPIRED' | 'UNSELLABLE';
export type AdjustmentType =
  | 'MANUAL_IN'
  | 'MANUAL_OUT'
  | 'PHYSICAL_COUNT'
  | 'DAMAGE'
  | 'LOSS'
  | 'EXPIRED'
  | 'PERSONAL_USE'
  | 'CORRECTION';

export interface InventoryVariant {
  id: number;
  product_id: number;
  variant_name: string;
  sku: string;
  barcode: string | null;
  purchase_price_override_paisa: number | null;
  avg_cost_paisa: number;
  sale_price_override_paisa: number | null;
  stock_qty_milli: number;
  is_active: number;
  effective_cost_paisa: number;
  effective_sale_price_paisa: number;
  stock_value_paisa: number;
  retail_value_paisa: number;
}

export interface InventoryItem {
  id: number;
  sku: string;
  barcode: string | null;
  name_bn: string;
  name_en: string;
  brand: string;
  category_id: number | null;
  category_name_bn: string | null;
  category_name_en: string | null;
  unit_id: number;
  unit_symbol_bn: string;
  unit_symbol_en: string;
  purchase_price_paisa: number;
  avg_cost_paisa: number;
  effective_avg_cost_paisa: number;
  sale_price_paisa: number;
  stock_qty_milli: number;
  low_stock_alert_milli: number;
  target_stock_milli: number;
  overstock_threshold_milli: number;
  is_active: number;
  stock_status: StockStatus;
  stock_value_paisa: number;
  retail_value_paisa: number;
  potential_profit_paisa: number;
  suggested_reorder_milli: number;
  variants: InventoryVariant[];
}

export interface InventorySummary {
  total_products: number;
  active_products: number;
  low_stock_count: number;
  out_of_stock_count: number;
  overstock_count: number;
  total_qty_milli: number;
  total_cost_value_paisa: number;
  total_retail_value_paisa: number;
  potential_gross_margin_paisa: number;
}

export interface StockMovementRow {
  id: number;
  product_id: number;
  variant_id: number | null;
  product_name_bn: string;
  product_name_en: string;
  product_sku: string;
  variant_name: string | null;
  unit_symbol_bn: string;
  unit_symbol_en: string;
  movement_type: string;
  reference_type: string;
  reference_id: string;
  quantity_delta_milli: number;
  balance_after_milli: number;
  unit_cost_paisa: number;
  reason: string;
  note: string;
  movement_date: string;
}

export interface StockAdjustmentRow {
  id: number;
  adjustment_no: string;
  adjustment_type: AdjustmentType;
  status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
  reason: string;
  notes: string;
  adjusted_at: string;
  confirmed_at: string | null;
  item_count: number;
}

export interface PurchaseRow {
  id: number;
  purchase_no: string;
  supplier_id: number | null;
  supplier_name_snapshot: string;
  supplier_invoice_no: string;
  status: 'DRAFT' | 'CONFIRMED' | 'CANCELLED';
  payment_status: 'UNPAID' | 'PARTIAL' | 'PAID';
  subtotal_paisa: number;
  discount_paisa: number;
  vat_paisa: number;
  additional_charges_paisa: number;
  total_paisa: number;
  paid_paisa: number;
  due_paisa: number;
  purchased_at: string;
  notes: string;
  item_count?: number;
}

export interface ReturnRow {
  id: number;
  return_no: string;
  return_type: 'SALE_RETURN' | 'PURCHASE_RETURN';
  original_sale_id: number | null;
  original_purchase_id: number | null;
  original_invoice_no?: string | null;
  original_purchase_no?: string | null;
  party_name_snapshot: string;
  status: string;
  total_paisa: number;
  refund_paisa: number;
  due_adjustment_paisa: number;
  refund_method: string;
  reason: string;
  returned_at: string;
  item_count?: number;
}

export interface ReturnDetail {
  return_record: ReturnRow;
  items: Array<{
    id: number;
    product_id: number;
    variant_id: number | null;
    product_name_snapshot: string;
    sku_snapshot: string;
    variant_name_snapshot: string;
    unit_symbol_snapshot: string;
    quantity_milli: number;
    unit_price_paisa: number;
    unit_cost_snapshot_paisa: number;
    line_total_paisa: number;
    condition: ReturnCondition;
  }>;
}

export interface ExchangeRow {
  id: number;
  exchange_no: string;
  customer_name_snapshot: string;
  original_invoice_no: string;
  replacement_invoice_no: string;
  return_no: string;
  returned_value_paisa: number;
  replacement_value_paisa: number;
  difference_paisa: number;
  settlement_type: 'CUSTOMER_PAYS' | 'REFUND' | 'DUE_ADJUST' | 'EVEN';
  settlement_amount_paisa: number;
  settlement_method: string;
  reason: string;
  exchanged_at: string;
}

export interface CashAccount {
  id: number;
  name_bn: string;
  name_en: string;
  account_type: 'CASH' | 'BANK' | 'MFS' | 'OTHER';
  account_number: string;
  institution_name: string;
  opening_balance_paisa: number;
  total_in_paisa: number;
  total_out_paisa: number;
  current_balance_paisa: number;
  is_default: number;
  is_active: number;
}

export interface CashbookCategory {
  id: number;
  entry_type: 'INCOME' | 'EXPENSE';
  name_bn: string;
  name_en: string;
  is_active: number;
}

export interface CashbookEntry {
  id: number;
  entry_no: string;
  entry_type: 'INCOME' | 'EXPENSE';
  category_id: number;
  category_name_bn: string;
  category_name_en: string;
  account_id: number;
  account_name_bn: string;
  account_name_en: string;
  amount_paisa: number;
  method: string;
  party_name: string;
  description: string;
  notes: string;
  status: 'DRAFT' | 'POSTED' | 'REVERSED';
  is_reversal: number;
  entry_date: string;
}

export interface CashBookLedgerEntry {
  id: string;
  date: string;
  source: string;
  ref_no: string;
  account_id: number;
  account_name_bn: string;
  direction: 'IN' | 'OUT' | 'TRANSFER';
  amount_paisa: number;
  description: string;
  method: string;
  counts_in_pl: boolean;
}

export interface ProfitSummary {
  date_from: string | null;
  date_to: string | null;
  gross_sales_paisa: number;
  discounts_paisa: number;
  tax_collected_excl_revenue_paisa: number;
  sales_returns_paisa: number;
  net_sales_paisa: number;
  cogs_sold_paisa: number;
  cogs_returned_paisa: number;
  net_cogs_paisa: number;
  gross_profit_paisa: number;
  operating_expenses_paisa: number;
  operating_profit_paisa: number;
  other_income_paisa: number;
  net_profit_paisa: number;
  invoice_count: number;
  return_count: number;
  cash_collected_paisa: number;
  cash_refunded_paisa: number;
  cash_outflow_paisa: number;
}
