import { ClientApiError } from './api';
import type { ApiErrorPayload, Language } from '../types/app';
import type {
  BillingSettings,
  DiscountType,
  PaymentMethod,
  PaymentStatus,
  PosCatalogProduct,
  SaleDetail,
  SalesListResult,
  SaleStatus,
  TaxMode,
} from '../types/phase3';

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
      message_bn: 'স্থানীয় সার্ভারের উত্তর পড়া যায়নি।',
      message_en: 'Could not read response from local backend.',
    });
  }
  if (!res.ok || !body.ok) {
    const errPayload = !body.ok
      ? body.error
      : {
          code: 'HTTP_ERROR',
          message_bn: 'অনুরোধ সম্পন্ন করা যায়নি।',
          message_en: `Request failed (${res.status})`,
        };
    notifyAuthError(res.status, errPayload.code);
    throw new ClientApiError(errPayload);
  }
  return body.data;
}

export const phase3Api = {
  getPosCatalog: (q = '', categoryId: number | null = null) => {
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (categoryId && categoryId > 0) qs.set('category_id', String(categoryId));
    const str = qs.toString();
    return req<PosCatalogProduct[]>(`/api/pos/catalog${str ? `?${str}` : ''}`);
  },

  getBillingSettings: () => req<BillingSettings>('/api/billing-settings'),
  updateBillingSettings: (payload: {
    tax_enabled?: boolean;
    tax_rate_bps?: number;
    tax_mode?: TaxMode;
    tax_label?: string;
    allow_price_edit_pos?: boolean;
    allow_negative_stock?: boolean;
    allow_credit_sales?: boolean;
    invoice_paper_format?: 'A4' | '80MM' | '58MM';
    invoice_terms_bn?: string;
    invoice_terms_en?: string;
  }) =>
    req<BillingSettings>('/api/billing-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listSales: (params: {
    q?: string;
    status?: string;
    payment_status?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.status) qs.set('status', params.status);
    if (params.payment_status) qs.set('payment_status', params.payment_status);
    if (params.date_from) qs.set('date_from', params.date_from);
    if (params.date_to) qs.set('date_to', params.date_to);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return req<SalesListResult>(`/api/sales?${qs.toString()}`);
  },

  getSale: (id: number) => req<SaleDetail>(`/api/sales/${id}`),

  createDraftSale: (payload: {
    idempotency_key?: string;
    customer_id: number | null;
    sale_date?: string;
    items: Array<{
      product_id: number;
      variant_id: number | null;
      quantity_milli: number;
      unit_price_paisa?: number;
      discount_type: DiscountType;
      discount_value: number;
    }>;
    overall_discount_type: DiscountType;
    overall_discount_value: number;
    additional_charges_paisa: number;
    apply_tax?: boolean;
    tax_rate_bps?: number;
    tax_mode?: TaxMode;
    notes: string;
  }) => req<SaleDetail>('/api/sales', { method: 'POST', body: JSON.stringify(payload) }),

  updateDraftSale: (
    id: number,
    payload: {
      customer_id: number | null;
      sale_date?: string;
      items: Array<{
        product_id: number;
        variant_id: number | null;
        quantity_milli: number;
        unit_price_paisa?: number;
        discount_type: DiscountType;
        discount_value: number;
      }>;
      overall_discount_type: DiscountType;
      overall_discount_value: number;
      additional_charges_paisa: number;
      apply_tax?: boolean;
      tax_rate_bps?: number;
      tax_mode?: TaxMode;
      notes: string;
    }
  ) => req<SaleDetail>(`/api/sales/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  postSale: (
    id: number,
    payload: {
      idempotency_key: string;
      payments: Array<{ method: PaymentMethod; amount_paisa: number; reference_note?: string }>;
    }
  ) => req<SaleDetail>(`/api/sales/${id}/post`, { method: 'POST', body: JSON.stringify(payload) }),

  recordPayment: (
    saleId: number,
    payload: {
      idempotency_key: string;
      method: PaymentMethod;
      amount_paisa: number;
      reference_note: string;
      paid_at?: string;
    }
  ) =>
    req<SaleDetail>(`/api/sales/${saleId}/payments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reversePayment: (paymentId: number, payload: { idempotency_key: string; reason: string }) =>
    req<SaleDetail>(`/api/payments/${paymentId}/reverse`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelSale: (saleId: number, payload: { idempotency_key: string; reason: string }) =>
    req<SaleDetail>(`/api/sales/${saleId}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

// ---- Exact Client-Side BigInt Math Helpers (mirrors server/phase3-services.ts) ----

export function makeIdempotencyKey(prefix: string): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${Date.now()}-${hex}`;
}

export function calcGrossLinePaisa(quantityMilli: number, unitPricePaisa: number): number {
  if (quantityMilli <= 0 || unitPricePaisa <= 0) return 0;
  return Number((BigInt(quantityMilli) * BigInt(unitPricePaisa) + 500n) / 1000n);
}

export function calcDiscountPaisa(
  eligiblePaisa: number,
  discountType: DiscountType,
  discountValue: number
): number {
  if (eligiblePaisa <= 0 || discountValue <= 0) return 0;
  if (discountType === 'FIXED') {
    return Math.min(eligiblePaisa, discountValue);
  }
  const capped = Math.min(10000, discountValue);
  return Number((BigInt(eligiblePaisa) * BigInt(capped) + 5000n) / 10000n);
}

export function calcTaxPaisa(taxablePaisa: number, rateBps: number, mode: TaxMode): number {
  if (taxablePaisa <= 0 || rateBps <= 0) return 0;
  if (mode === 'EXCLUSIVE') {
    return Number((BigInt(taxablePaisa) * BigInt(rateBps) + 5000n) / 10000n);
  }
  const denom = 10000n + BigInt(rateBps);
  return Number((BigInt(taxablePaisa) * BigInt(rateBps) + denom / 2n) / denom);
}

/** Converts "7.5" percent string -> 750 basis points without float math. */
export function inputPercentToBps(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/%/g, '')
    .trim();
  if (!cleaned) return 0;
  const m = cleaned.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!m) return NaN;
  const whole = BigInt(m[1]);
  const frac = BigInt((m[2] ?? '').padEnd(2, '0'));
  return Number(whole * 100n + frac);
}

export function bpsToInputPercent(bps: number): string {
  const safe = Math.max(0, Math.trunc(bps));
  const whole = Math.trunc(safe / 100);
  const rem = safe % 100;
  if (rem === 0) return String(whole);
  return `${whole}.${String(rem).padStart(2, '0').replace(/0$/, '')}`;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { bn: string; en: string }> = {
  CASH: { bn: 'নগদ', en: 'Cash' },
  BKASH: { bn: 'বিকাশ', en: 'bKash' },
  NAGAD: { bn: 'নগদ (MFS)', en: 'Nagad' },
  ROCKET: { bn: 'রকেট', en: 'Rocket' },
  BANK: { bn: 'ব্যাংক', en: 'Bank' },
  CARD: { bn: 'কার্ড', en: 'Card' },
  OTHER: { bn: 'অন্যান্য', en: 'Other' },
};

export const SALE_STATUS_LABELS: Record<SaleStatus, { bn: string; en: string; colorClass: string }> = {
  DRAFT: {
    bn: 'খসড়া',
    en: 'Draft',
    colorClass: 'text-amber-700 dark:text-amber-400',
  },
  CONFIRMED: {
    bn: 'পোস্টকৃত',
    en: 'Posted',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
  },
  CANCELLED: {
    bn: 'বাতিল',
    en: 'Cancelled',
    colorClass: 'text-red-700 dark:text-red-400',
  },
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { bn: string; en: string; colorClass: string }> = {
  PAID: {
    bn: 'পরিশোধিত',
    en: 'Paid',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
  },
  PARTIAL: {
    bn: 'আংশিক',
    en: 'Partial',
    colorClass: 'text-amber-700 dark:text-amber-400',
  },
  UNPAID: {
    bn: 'বকেয়া',
    en: 'Unpaid',
    colorClass: 'text-red-700 dark:text-red-400',
  },
};

export function labelOf<T extends string>(
  map: Record<T, { bn: string; en: string }>,
  key: T,
  lang: Language
): string {
  return lang === 'bn' ? map[key].bn : map[key].en;
}
