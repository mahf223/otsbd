import { ClientApiError } from './api';
import type { ApiErrorPayload } from '../types/app';

import { apiFetch } from './api-transport';
import { buildAuthHeaders, notifyAuthError } from './auth-token';

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(url, {
    ...init,
    headers: buildAuthHeaders(init?.headers),
  });
  const json = (await res.json()) as { ok: boolean; data?: T; error?: ApiErrorPayload };
  if (!res.ok || !json.ok) {
    const err = json.error ?? {
      code: 'API_ERROR',
      message_bn: 'অনুরোধ সম্পন্ন করা যায়নি।',
      message_en: 'Request failed.',
    };
    notifyAuthError(res.status, err.code);
    throw new ClientApiError(err);
  }
  return json.data as T;
}

export interface ReportFilterParams {
  sub_type?: string;
  preset?: string;
  date_from?: string;
  date_to?: string;
  product_id?: number | null;
  category_id?: number | null;
  customer_id?: number | null;
  supplier_id?: number | null;
  account_id?: number | null;
  payment_method?: string;
  status?: string;
  invoice_no?: string;
  q?: string;
  page?: number;
  limit?: number;
}

function buildQs(params: ReportFilterParams): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      qs.set(k, String(v));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export interface GenericReportResponse {
  report_type: string;
  sub_type?: string;
  date_range: { date_from: string; date_to: string; preset: string };
  summary: Record<string, number | string | boolean>;
  items?: Array<Record<string, unknown>>;
  pagination?: { page: number; limit: number; total: number; total_pages: number };
  cash_flow?: Record<string, number>;
  income_breakdown?: Array<{ name_bn: string; name_en: string; amount_paisa: number }>;
  expense_breakdown?: Array<{ name_bn: string; name_en: string; amount_paisa: number }>;
  customer?: Record<string, unknown> | null;
  supplier?: Record<string, unknown> | null;
  sign_explanation_bn?: string;
  sign_explanation_en?: string;
  data_limitation_bn?: string | null;
  data_limitation_en?: string | null;
  notice_bn?: string;
  notice_en?: string;
}

export interface AnalyticsResponse {
  date_range: { date_from: string; date_to: string; preset: string };
  kpis: {
    total_sales_paisa: number;
    net_revenue_paisa: number;
    gross_profit_paisa: number;
    net_profit_paisa: number;
    total_expenses_paisa: number;
    customer_due_paisa: number;
    supplier_due_paisa: number;
    inventory_value_paisa: number;
    total_invoices: number;
  };
  charts: {
    sales_trend: Array<{ date: string; sales_paisa: number; invoice_count: number }>;
    revenue_vs_expense: Array<{ date: string; revenue_paisa: number; expense_paisa: number; profit_paisa: number }>;
    profit_trend: Array<{ date: string; profit_paisa: number }>;
    monthly_comparison: Array<{ month: string; sales_paisa: number; invoice_count: number }>;
    category_sales: Array<{ name_bn: string; name_en: string; sales_paisa: number }>;
    top_products: Array<{ name_bn: string; name_en: string; qty_milli: number; sales_paisa: number }>;
    payment_distribution: Array<{ method: string; amount_paisa: number }>;
    expense_categories: Array<{ name_bn: string; name_en: string; amount_paisa: number }>;
    inventory_status: Array<{ key: string; name_bn: string; name_en: string; count: number }>;
  };
  data_limitation_bn: string | null;
  data_limitation_en: string | null;
}

export interface EnhancedBackupRecord {
  id: number;
  file_name: string;
  file_size_bytes: number;
  schema_version: number;
  integrity_status: string;
  backup_type?: 'MANUAL' | 'AUTO' | 'SAFETY';
  format_version?: string;
  app_version?: string;
  business_id?: string;
  checksum_sha256?: string;
  file_count?: number;
  destination_path?: string;
  note: string;
  created_at: string;
  exists_on_disk: boolean;
}

export interface BackupSettingsData {
  auto_enabled: boolean;
  frequency: 'DAILY' | 'WEEKLY';
  backup_directory: string;
  max_retained_auto: number;
  last_auto_backup_at: string | null;
  last_backup_status: string;
  last_backup_message: string;
  business_identifier: string;
  updated_at: string;
}

export interface BackupValidationResult {
  valid: boolean;
  compatible: boolean;
  integrity_ok: boolean;
  foreign_key_violations: number;
  current_schema_version: number;
  manifest: {
    format_version: string;
    app_name: string;
    app_version: string;
    schema_version: number;
    created_at: string;
    business_id: string;
    shop_name_bn: string;
    shop_name_en: string;
    backup_type: string;
    note: string;
    files: Array<{ path: string; size_bytes: number; sha256: string }>;
  };
  table_summary: { products: number; customers: number; sales: number };
}

export const phase5Api = {
  fetchReport: (endpoint: string, params: ReportFilterParams) =>
    req<GenericReportResponse>(`/api/reports/${endpoint}${buildQs(params)}`),

  getAnalytics: (params: ReportFilterParams) =>
    req<AnalyticsResponse>(`/api/analytics${buildQs(params)}`),

  getExportUrl: (
    format: 'xlsx' | 'csv',
    reportType: string,
    params: ReportFilterParams,
    lang: 'bn' | 'en'
  ) => {
    const qs = new URLSearchParams();
    qs.set('report_type', reportType);
    qs.set('lang', lang);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    });
    return `/api/reports/export/${format}?${qs.toString()}`;
  },

  listBackupsV2: () => req<EnhancedBackupRecord[]>('/api/backup-v2/list'),
  getBackupSettings: () => req<BackupSettingsData>('/api/backup-v2/settings'),
  updateBackupSettings: (patch: Partial<Pick<BackupSettingsData, 'auto_enabled' | 'frequency' | 'backup_directory' | 'max_retained_auto'>>) =>
    req<BackupSettingsData>('/api/backup-v2/settings', { method: 'PUT', body: JSON.stringify(patch) }),
  createBackupV2: (payload: { note?: string; destination_dir?: string }) =>
    req<EnhancedBackupRecord>('/api/backup-v2/create', { method: 'POST', body: JSON.stringify(payload) }),
  runAutoCheck: () => req<{ triggered: boolean; file_name?: string; error?: string }>('/api/backup-v2/run-auto-check', { method: 'POST' }),
  validateBackup: (payload: { file_name?: string; archive_base64?: string }) =>
    req<BackupValidationResult>('/api/backup-v2/validate', { method: 'POST', body: JSON.stringify(payload) }),
  restoreBackup: (payload: { file_name?: string; archive_base64?: string; confirm_replace: boolean }) =>
    req<{ restored: boolean; safety_backup_file: string; manifest: BackupValidationResult['manifest'] }>(
      '/api/backup-v2/restore',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
};
