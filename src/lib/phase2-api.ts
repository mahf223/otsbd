import { ClientApiError } from './api';
import type { ApiErrorPayload } from '../types/app';
import type {
  CategoryRow,
  CsvImportResult,
  CsvPreviewResult,
  CustomerProfileData,
  CustomerRow,
  CustomerType,
  PaginatedResult,
  ProductDetail,
  ProductRow,
  SupplierProfileData,
  SupplierRow,
  UnitRow,
} from '../types/phase2';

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

export const phase2Api = {
  // Units
  listUnits: () => req<UnitRow[]>('/api/units'),
  createUnit: (payload: {
    name_bn: string;
    name_en: string;
    symbol_bn: string;
    symbol_en: string;
    allow_fraction: boolean;
  }) => req<UnitRow>('/api/units', { method: 'POST', body: JSON.stringify(payload) }),
  updateUnit: (
    id: number,
    payload: Partial<{
      name_bn: string;
      name_en: string;
      symbol_bn: string;
      symbol_en: string;
      allow_fraction: boolean;
      is_active: boolean;
    }>
  ) => req<UnitRow>(`/api/units/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  // Categories
  listCategories: (q = '') =>
    req<CategoryRow[]>(`/api/categories${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createCategory: (payload: {
    name_bn: string;
    name_en: string;
    parent_id: number | null;
    description: string;
  }) => req<CategoryRow>('/api/categories', { method: 'POST', body: JSON.stringify(payload) }),
  updateCategory: (
    id: number,
    payload: Partial<{
      name_bn: string;
      name_en: string;
      parent_id: number | null;
      description: string;
      is_active: boolean;
    }>
  ) => req<CategoryRow>(`/api/categories/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCategory: (id: number, reassign_to_category_id: number | null = null) =>
    req<{ deleted: boolean; reassigned_products: number }>(`/api/categories/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reassign_to_category_id }),
    }),

  // Products & Variants
  listProducts: (params: {
    q?: string;
    category_id?: number | null;
    status?: 'all' | 'active' | 'inactive';
    stock?: 'all' | 'low' | 'out';
    sort_by?: string;
    sort_dir?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category_id) qs.set('category_id', String(params.category_id));
    if (params.status) qs.set('status', params.status);
    if (params.stock) qs.set('stock', params.stock);
    if (params.sort_by) qs.set('sort_by', params.sort_by);
    if (params.sort_dir) qs.set('sort_dir', params.sort_dir);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return req<PaginatedResult<ProductRow>>(`/api/products?${qs.toString()}`);
  },
  getProduct: (id: number) => req<ProductDetail>(`/api/products/${id}`),
  createProduct: (payload: Record<string, unknown>) =>
    req<ProductDetail>('/api/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id: number, payload: Record<string, unknown>) =>
    req<ProductDetail>(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  addVariant: (productId: number, payload: Record<string, unknown>) =>
    req<ProductDetail>(`/api/products/${productId}/variants`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateVariant: (variantId: number, payload: Record<string, unknown>) =>
    req<ProductDetail>(`/api/variants/${variantId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Customers
  listCustomers: (params: {
    q?: string;
    customer_type?: string;
    status?: 'all' | 'active' | 'inactive';
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.customer_type) qs.set('customer_type', params.customer_type);
    if (params.status) qs.set('status', params.status);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return req<PaginatedResult<CustomerRow>>(`/api/customers?${qs.toString()}`);
  },
  getCustomer: (id: number) => req<CustomerProfileData>(`/api/customers/${id}`),
  createCustomer: (payload: {
    name: string;
    phone: string;
    email: string;
    address: string;
    customer_type: CustomerType;
    opening_balance_paisa: number;
    credit_limit_paisa: number;
    notes: string;
    allow_duplicate_phone: boolean;
  }) => req<CustomerProfileData>('/api/customers', { method: 'POST', body: JSON.stringify(payload) }),
  updateCustomer: (id: number, payload: Record<string, unknown>) =>
    req<CustomerProfileData>(`/api/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Suppliers
  listSuppliers: (params: {
    q?: string;
    status?: 'all' | 'active' | 'inactive';
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.status) qs.set('status', params.status);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return req<PaginatedResult<SupplierRow>>(`/api/suppliers?${qs.toString()}`);
  },
  getSupplier: (id: number) => req<SupplierProfileData>(`/api/suppliers/${id}`),
  createSupplier: (payload: {
    company_name: string;
    contact_person: string;
    phone: string;
    email: string;
    address: string;
    opening_balance_paisa: number;
    notes: string;
    allow_duplicate_phone: boolean;
  }) => req<SupplierProfileData>('/api/suppliers', { method: 'POST', body: JSON.stringify(payload) }),
  updateSupplier: (id: number, payload: Record<string, unknown>) =>
    req<SupplierProfileData>(`/api/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // CSV
  previewCsv: (entity: 'products' | 'customers' | 'suppliers', csv_text: string) =>
    req<CsvPreviewResult>(`/api/csv/${entity}/preview`, {
      method: 'POST',
      body: JSON.stringify({ csv_text }),
    }),
  importCsv: (entity: 'products' | 'customers' | 'suppliers', csv_text: string) =>
    req<CsvImportResult>(`/api/csv/${entity}/import`, {
      method: 'POST',
      body: JSON.stringify({ csv_text }),
    }),
};

/** Exact string-to-paisa converter for frontend forms (no float multiplication). */
export function inputTakaToPaisa(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/,/g, '');
  if (!cleaned) return 0;
  const m = cleaned.match(/^(-)?(\d+)(?:\.(\d{1,2}))?$/);
  if (!m) return NaN;
  const neg = m[1] === '-';
  const taka = BigInt(m[2]);
  const paisa = BigInt((m[3] ?? '').padEnd(2, '0'));
  const total = Number(taka * 100n + paisa);
  return neg ? -total : total;
}

export function paisaToInputTaka(paisa: number): string {
  const safe = Math.trunc(paisa);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const taka = Math.trunc(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return `${neg ? '-' : ''}${taka}`;
  return `${neg ? '-' : ''}${taka}.${String(rem).padStart(2, '0')}`;
}

export function inputQtyToMilli(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/,/g, '');
  if (!cleaned) return 0;
  const m = cleaned.match(/^(\d+)(?:\.(\d{1,3}))?$/);
  if (!m) return NaN;
  const whole = BigInt(m[1]);
  const frac = BigInt((m[2] ?? '').padEnd(3, '0'));
  return Number(whole * 1000n + frac);
}

export function formatMilliQty(milli: number, numeralFormat: 'bn' | 'en'): string {
  const safe = Math.trunc(milli);
  const neg = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.trunc(abs / 1000);
  const rem = abs % 1000;
  const str =
    rem === 0
      ? `${neg ? '-' : ''}${whole.toLocaleString('en-IN')}`
      : `${neg ? '-' : ''}${whole.toLocaleString('en-IN')}.${String(rem).padStart(3, '0').replace(/0+$/, '')}`;
  return numeralFormat === 'bn'
    ? str.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])
    : str;
}
