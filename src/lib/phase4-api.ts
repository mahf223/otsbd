import { ClientApiError } from './api';
import type { ApiErrorPayload, Language } from '../types/app';
import type {
  AdjustmentType,
  CashAccount,
  CashbookCategory,
  CashbookEntry,
  CashBookLedgerEntry,
  ExchangeRow,
  InventoryItem,
  InventorySummary,
  ProfitSummary,
  PurchaseRow,
  ReturnCondition,
  ReturnDetail,
  ReturnRow,
  StockAdjustmentRow,
  StockMovementRow,
  StockStatus,
} from '../types/phase4';
import type { PaymentMethod } from '../types/phase3';

import { apiFetch } from './api-transport';
import { buildAuthHeaders, notifyAuthError } from './auth-token';

async function req<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await apiFetch(url, {
    ...options,
    headers: buildAuthHeaders(options?.headers),
  });
  let body: { ok: true; data: T } | { ok: false; error: ApiErrorPayload };
  try {
    body = await res.json();
  } catch {
    notifyAuthError(res.status, res.status === 423 ? 'SESSION_LOCKED' : 'UNAUTHORIZED');
    throw new ClientApiError({
      code: 'PARSE_ERROR',
      message_bn: 'সার্ভারের উত্তর পড়া যায়নি।',
      message_en: 'Failed to parse server response.',
    });
  }
  if (!res.ok || !body.ok) {
    const errPayload = !body.ok
      ? body.error
      : {
          code: 'HTTP_ERROR',
          message_bn: 'অনুরোধ ব্যর্থ হয়েছে।',
          message_en: `Request failed (${res.status})`,
        };
    notifyAuthError(res.status, errPayload.code);
    throw new ClientApiError(errPayload);
  }
  return body.data;
}

export const phase4Api = {
  // Inventory
  getInventory: (params?: { q?: string; category_id?: number | null; stock_filter?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.category_id) qs.set('category_id', String(params.category_id));
    if (params?.stock_filter && params.stock_filter !== 'ALL') qs.set('stock_filter', params.stock_filter);
    const s = qs.toString();
    return req<{ items: InventoryItem[]; summary: InventorySummary }>(`/api/inventory${s ? `?${s}` : ''}`);
  },
  updateThresholds: (
    productId: number,
    payload: { low_stock_alert_milli?: number; target_stock_milli?: number; overstock_threshold_milli?: number }
  ) => req(`/api/inventory/${productId}/thresholds`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getStockMovements: (params?: { q?: string; movement_type?: string; date_from?: string; date_to?: string; product_id?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.movement_type && params.movement_type !== 'ALL') qs.set('movement_type', params.movement_type);
    if (params?.date_from) qs.set('date_from', params.date_from);
    if (params?.date_to) qs.set('date_to', params.date_to);
    if (params?.product_id) qs.set('product_id', String(params.product_id));
    const s = qs.toString();
    return req<{ items: StockMovementRow[]; limit: number }>(`/api/stock-movements${s ? `?${s}` : ''}`);
  },
  listAdjustments: () => req<StockAdjustmentRow[]>('/api/stock-adjustments'),
  createAdjustment: (payload: {
    adjustment_type: AdjustmentType;
    reason: string;
    notes?: string;
    auto_confirm?: boolean;
    items: Array<{ product_id: number; variant_id?: number | null; quantity_milli: number; reason?: string }>;
  }) => req('/api/stock-adjustments', { method: 'POST', body: JSON.stringify(payload) }),

  // Purchases
  listPurchases: (params?: { q?: string; status?: string; payment_status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.status) qs.set('status', params.status);
    if (params?.payment_status) qs.set('payment_status', params.payment_status);
    const s = qs.toString();
    return req<PurchaseRow[]>(`/api/purchases${s ? `?${s}` : ''}`);
  },
  getPurchase: (id: number) =>
    req<{ purchase: PurchaseRow; items: Array<Record<string, unknown>>; payments: Array<Record<string, unknown>> }>(
      `/api/purchases/${id}`
    ),
  getPurchaseReturnEligibility: (id: number) =>
    req<{
      purchase_id: number;
      purchase_no: string;
      supplier_name_snapshot: string;
      due_paisa: number;
      eligible: boolean;
      items: Array<{
        purchase_item_id: number;
        product_id: number;
        variant_id: number | null;
        product_name_snapshot: string;
        variant_name_snapshot: string;
        unit_symbol_snapshot: string;
        purchased_qty_milli: number;
        returned_qty_milli: number;
        returnable_qty_milli: number;
        unit_cost_paisa: number;
      }>;
    }>(`/api/purchases/${id}/return-eligibility`),
  createPurchase: (payload: {
    supplier_id?: number | null;
    supplier_invoice_no?: string;
    discount_paisa?: number;
    vat_paisa?: number;
    additional_charges_paisa?: number;
    notes?: string;
    auto_confirm?: boolean;
    paid_paisa?: number;
    payment_method?: PaymentMethod;
    items: Array<{ product_id: number; variant_id?: number | null; quantity_milli: number; unit_cost_paisa: number; discount_paisa?: number }>;
  }) => req<{ purchase: PurchaseRow }>('/api/purchases', { method: 'POST', body: JSON.stringify(payload) }),
  recordPurchasePayment: (purchaseId: number, payload: { method: PaymentMethod; amount_paisa: number; reference_note?: string }) =>
    req<{ purchase: PurchaseRow }>(`/api/purchases/${purchaseId}/payments`, { method: 'POST', body: JSON.stringify(payload) }),

  // Returns & Exchanges
  getSaleReturnEligibility: (saleId: number) =>
    req<{
      sale_id: number;
      invoice_no: string;
      status: string;
      eligible: boolean;
      items: Array<{
        sale_item_id: number;
        product_id: number;
        variant_id: number | null;
        product_name_snapshot: string;
        variant_name_snapshot: string;
        unit_symbol_snapshot: string;
        sold_qty_milli: number;
        returned_qty_milli: number;
        returnable_qty_milli: number;
        unit_price_paisa: number;
      }>;
    }>(`/api/sales/${saleId}/return-eligibility`),
  listReturns: (type?: 'SALE_RETURN' | 'PURCHASE_RETURN') =>
    req<ReturnRow[]>(`/api/returns${type ? `?type=${type}` : ''}`),
  getReturn: (id: number) => req<ReturnDetail>(`/api/returns/${id}`),
  createSalesReturn: (payload: {
    original_sale_id: number;
    reason: string;
    notes?: string;
    refund_paisa: number;
    due_adjustment_paisa: number;
    refund_method: PaymentMethod;
    items: Array<{ sale_item_id?: number; product_id: number; variant_id?: number | null; quantity_milli: number; condition: ReturnCondition }>;
  }) => req<ReturnDetail>('/api/returns/sales', { method: 'POST', body: JSON.stringify(payload) }),
  createPurchaseReturn: (payload: {
    original_purchase_id: number;
    reason: string;
    notes?: string;
    refund_paisa: number;
    due_adjustment_paisa: number;
    refund_method: PaymentMethod;
    items: Array<{ purchase_item_id?: number; product_id: number; variant_id?: number | null; quantity_milli: number; condition: ReturnCondition }>;
  }) => req<ReturnDetail>('/api/returns/purchases', { method: 'POST', body: JSON.stringify(payload) }),
  listExchanges: () => req<ExchangeRow[]>('/api/exchanges'),
  createExchange: (payload: {
    original_sale_id: number;
    reason: string;
    notes?: string;
    return_items: Array<{ sale_item_id?: number; product_id: number; variant_id?: number | null; quantity_milli: number; condition: ReturnCondition }>;
    replacement_items: Array<{ product_id: number; variant_id?: number | null; quantity_milli: number; discount_type?: 'FIXED' | 'PERCENT'; discount_value?: number }>;
    settlement_amount_paisa: number;
    settlement_method: PaymentMethod;
  }) => req('/api/exchanges', { method: 'POST', body: JSON.stringify(payload) }),

  // Cash Accounts, Transfers & Cashbook
  listCashAccounts: () => req<{ accounts: CashAccount[]; total_balance_paisa: number }>('/api/cash-accounts'),
  createCashAccount: (payload: {
    name_bn: string;
    name_en?: string;
    account_type: 'CASH' | 'BANK' | 'MFS' | 'OTHER';
    account_number?: string;
    institution_name?: string;
    opening_balance_paisa?: number;
  }) => req<CashAccount>('/api/cash-accounts', { method: 'POST', body: JSON.stringify(payload) }),
  createTransfer: (payload: { from_account_id: number; to_account_id: number; amount_paisa: number; note?: string }) =>
    req('/api/cash-transfers', { method: 'POST', body: JSON.stringify(payload) }),
  listCashbookCategories: (entryType?: 'INCOME' | 'EXPENSE') =>
    req<CashbookCategory[]>(`/api/cashbook/categories${entryType ? `?entry_type=${entryType}` : ''}`),
  createCashbookCategory: (payload: { entry_type: 'INCOME' | 'EXPENSE'; name_bn: string; name_en?: string }) =>
    req<CashbookCategory>('/api/cashbook/categories', { method: 'POST', body: JSON.stringify(payload) }),
  listCashbookEntries: (params?: { entry_type?: string; category_id?: number; q?: string; date_from?: string; date_to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.entry_type) qs.set('entry_type', params.entry_type);
    if (params?.category_id) qs.set('category_id', String(params.category_id));
    if (params?.q) qs.set('q', params.q);
    if (params?.date_from) qs.set('date_from', params.date_from);
    if (params?.date_to) qs.set('date_to', params.date_to);
    const s = qs.toString();
    return req<{ items: CashbookEntry[]; totals: { total_income_paisa: number; total_expense_paisa: number } }>(
      `/api/cashbook/entries${s ? `?${s}` : ''}`
    );
  },
  createCashbookEntry: (payload: {
    entry_type: 'INCOME' | 'EXPENSE';
    category_id: number;
    account_id: number;
    amount_paisa: number;
    method: PaymentMethod;
    party_name?: string;
    description?: string;
    entry_date?: string;
  }) => req<CashbookEntry>('/api/cashbook/entries', { method: 'POST', body: JSON.stringify(payload) }),
  reverseCashbookEntry: (id: number, reason: string) =>
    req(`/api/cashbook/entries/${id}/reverse`, { method: 'POST', body: JSON.stringify({ reason }) }),
  getCashBookLedger: (params?: { account_id?: number; date_from?: string; date_to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.account_id) qs.set('account_id', String(params.account_id));
    if (params?.date_from) qs.set('date_from', params.date_from);
    if (params?.date_to) qs.set('date_to', params.date_to);
    const s = qs.toString();
    return req<{
      accounts: CashAccount[];
      total_balance_paisa: number;
      entries: CashBookLedgerEntry[];
      period_in_paisa: number;
      period_out_paisa: number;
      period_net_paisa: number;
    }>(`/api/cashbook/ledger${s ? `?${s}` : ''}`);
  },

  // Dues
  getCustomerDues: () =>
    req<{
      customers: Array<{
        id: number;
        code: string;
        name: string;
        phone: string;
        current_balance_paisa: number;
        unpaid_invoice_count: number;
        invoice_due_total_paisa: number;
      }>;
      total_due_paisa: number;
    }>('/api/dues/customers'),
  getCustomerStatement: (id: number) =>
    req<{
      customer: { id: number; name: string; phone: string; current_balance_paisa: number };
      invoices: Array<{ id: number; invoice_no: string; sold_at: string; total_paisa: number; paid_paisa: number; due_paisa: number; payment_status: string }>;
      payments: Array<{ id: number; payment_no: string; invoice_no?: string; direction: string; method: string; amount_paisa: number; paid_at: string; is_reversed: number; is_reversal: number }>;
      returns: Array<{ id: number; return_no: string; returned_at: string; total_paisa: number; refund_paisa: number; due_adjustment_paisa: number }>;
    }>(`/api/dues/customers/${id}/statement`),
  allocateCustomerPayment: (
    customerId: number,
    payload: { method: PaymentMethod; reference_note?: string; allocations: Array<{ document_id: number; amount_paisa: number }> }
  ) => req(`/api/dues/customers/${customerId}/allocate`, { method: 'POST', body: JSON.stringify(payload) }),
  getSupplierDues: () =>
    req<{
      suppliers: Array<{
        id: number;
        code: string;
        company_name: string;
        phone: string;
        current_balance_paisa: number;
        unpaid_purchase_count: number;
        purchase_due_total_paisa: number;
      }>;
      total_due_paisa: number;
    }>('/api/dues/suppliers'),
  getSupplierStatement: (id: number) =>
    req<{
      supplier: { id: number; company_name: string; phone: string; current_balance_paisa: number };
      purchases: Array<{ id: number; purchase_no: string; purchased_at: string; total_paisa: number; paid_paisa: number; due_paisa: number; payment_status: string }>;
      payments: Array<{ id: number; payment_no: string; purchase_no?: string; direction: string; method: string; amount_paisa: number; paid_at: string; is_reversed: number; is_reversal: number }>;
      returns: Array<{ id: number; return_no: string; returned_at: string; total_paisa: number; refund_paisa: number; due_adjustment_paisa: number }>;
    }>(`/api/dues/suppliers/${id}/statement`),
  allocateSupplierPayment: (
    supplierId: number,
    payload: { method: PaymentMethod; reference_note?: string; allocations: Array<{ document_id: number; amount_paisa: number }> }
  ) => req(`/api/dues/suppliers/${supplierId}/allocate`, { method: 'POST', body: JSON.stringify(payload) }),

  // Profit Summary
  getProfitSummary: (params?: { date_from?: string; date_to?: string }) => {
    const qs = new URLSearchParams();
    if (params?.date_from) qs.set('date_from', params.date_from);
    if (params?.date_to) qs.set('date_to', params.date_to);
    const s = qs.toString();
    return req<ProfitSummary>(`/api/profit-summary${s ? `?${s}` : ''}`);
  },
};

export const STOCK_STATUS_LABELS: Record<StockStatus, { bn: string; en: string; colorClass: string }> = {
  IN_STOCK: { bn: 'পর্যাপ্ত স্টক', en: 'In Stock', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  LOW_STOCK: { bn: 'স্টক কম', en: 'Low Stock', colorClass: 'text-amber-700 dark:text-amber-400' },
  OUT_OF_STOCK: { bn: 'স্টক শেষ', en: 'Out of Stock', colorClass: 'text-red-600 dark:text-red-400' },
  OVERSTOCK: { bn: 'অতিরিক্ত স্টক', en: 'Overstock', colorClass: 'text-[#0A7B9C] dark:text-[#1FBBE8]' },
  INACTIVE: { bn: 'নিষ্ক্রিয়', en: 'Inactive', colorClass: 'text-slate-400 dark:text-slate-500' },
};

export const MOVEMENT_TYPE_LABELS: Record<string, { bn: string; en: string }> = {
  OPENING: { bn: 'প্রারম্ভিক স্টক', en: 'Opening' },
  PURCHASE: { bn: 'ক্রয়', en: 'Purchase' },
  PURCHASE_CANCEL: { bn: 'ক্রয় বাতিল', en: 'Purchase Cancel' },
  SALE: { bn: 'বিক্রয়', en: 'Sale' },
  SALE_CANCEL: { bn: 'চালান বাতিল', en: 'Sale Cancel' },
  SALE_RETURN: { bn: 'বিক্রয় ফেরত', en: 'Sale Return' },
  PURCHASE_RETURN: { bn: 'ক্রয় ফেরত', en: 'Purchase Return' },
  ADJUSTMENT_IN: { bn: 'সমন্বয় (+)', en: 'Adjustment In' },
  ADJUSTMENT_OUT: { bn: 'সমন্বয় (-)', en: 'Adjustment Out' },
  DAMAGE: { bn: 'ক্ষতি/নষ্ট', en: 'Damage' },
  LOSS: { bn: 'ঘাটতি/হারানো', en: 'Loss' },
  EXPIRED: { bn: 'মেয়াদোত্তীর্ণ', en: 'Expired' },
  PERSONAL_USE: { bn: 'ব্যক্তিগত ব্যবহার', en: 'Personal Use' },
  EXCHANGE_IN: { bn: 'বিনিময় (+)', en: 'Exchange In' },
  EXCHANGE_OUT: { bn: 'বিনিময় (-)', en: 'Exchange Out' },
};

export const ADJUSTMENT_TYPE_LABELS: Record<AdjustmentType, { bn: string; en: string }> = {
  PHYSICAL_COUNT: { bn: 'সরাসরি গণনা (Physical Count)', en: 'Physical Count' },
  MANUAL_IN: { bn: 'স্টক বৃদ্ধি (+)', en: 'Manual Increase (+)' },
  MANUAL_OUT: { bn: 'স্টক হ্রাস (-)', en: 'Manual Decrease (-)' },
  DAMAGE: { bn: 'ক্ষতিগ্রস্ত পণ্য (Damage)', en: 'Damage' },
  LOSS: { bn: 'ঘাটতি/হারানো (Loss)', en: 'Loss' },
  EXPIRED: { bn: 'মেয়াদোত্তীর্ণ (Expired)', en: 'Expired' },
  PERSONAL_USE: { bn: 'ব্যক্তিগত ব্যবহার', en: 'Personal Use' },
  CORRECTION: { bn: 'ভুল সংশোধন (-)', en: 'Error Correction (-)' },
};

export const CONDITION_LABELS: Record<ReturnCondition, { bn: string; en: string }> = {
  RESELLABLE: { bn: 'পুনঃবিক্রয়যোগ্য (স্টকে যোগ হবে)', en: 'Resellable (restock)' },
  DAMAGED: { bn: 'ক্ষতিগ্রস্ত (স্টকে যোগ হবে না)', en: 'Damaged (no restock)' },
  EXPIRED: { bn: 'মেয়াদোত্তীর্ণ (স্টকে যোগ হবে না)', en: 'Expired (no restock)' },
  UNSELLABLE: { bn: 'অবিক্রয়যোগ্য (স্টকে যোগ হবে না)', en: 'Unsellable (no restock)' },
};

export function movementLabel(type: string, lang: Language): string {
  const entry = MOVEMENT_TYPE_LABELS[type];
  if (!entry) return type;
  return lang === 'bn' ? entry.bn : entry.en;
}
