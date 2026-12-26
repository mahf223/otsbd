import { ClientApiError } from './api';
import { apiFetch } from './api-transport';
import { buildAuthHeaders, downloadWithAuth, notifyAuthError } from './auth-token';
import type { ApiErrorPayload } from '../types/app';

export interface AuthStatus {
  needs_enrollment: boolean;
  user_count: number;
  setup_completed: boolean;
  shop_name_bn: string;
  shop_name_en: string;
  default_language: 'bn' | 'en';
  theme: 'light' | 'dark';
  numeral_format: 'bn' | 'en';
  has_logo: boolean;
}

export interface AuthUser {
  id: number;
  full_name: string;
  username: string;
  phone: string;
  role_id: number;
  role_code: string;
  role_name_bn: string;
  role_name_en: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  must_change_password: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  language: 'bn' | 'en';
  numeral_format: 'bn' | 'en';
  theme: 'light' | 'dark' | 'system';
  table_page_size: number;
  default_dashboard_view: string;
}

export interface SystemSettings {
  id: number;
  date_format: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'DD-MMM-YYYY';
  time_format: '12H' | '24H';
  timezone: string;
  default_landing_page: string;
  theme_mode: 'light' | 'dark' | 'system';
  min_password_length: number;
  max_failed_attempts: number;
  lockout_duration_minutes: number;
  session_timeout_minutes: number;
  session_max_hours: number;
  auto_lock_enabled: number;
  reauth_window_minutes: number;
  max_cashier_discount_bps: number;
  max_cashier_discount_paisa: number;
  business_logo_path: string;
  show_logo_on_invoice: number;
  show_contact_on_invoice: number;
  show_customer_on_invoice: number;
  default_payment_method: string;
}

export interface RecoveryStatus {
  remaining: number;
}

export interface LoginPayload {
  token: string;
  expires_at: string;
  user: AuthUser;
  permissions: string[];
  preferences: UserPreferences;
}

export interface MePayload {
  user: AuthUser;
  permissions: string[];
  is_locked: boolean;
  expires_at: string;
  last_reauth_at: string;
  preferences: UserPreferences;
  recovery: RecoveryStatus;
}

export interface PermissionItem {
  key: string;
  module: string;
  action: string;
  label_bn: string;
  label_en: string;
  is_sensitive: number;
  sort_order: number;
}

export interface RoleItem {
  id: number;
  code: string;
  name_bn: string;
  name_en: string;
  description_bn: string;
  description_en: string;
  is_system_role: boolean;
  is_active: boolean;
  member_count: number;
  permissions: string[];
  created_at: string;
  updated_at: string;
}

export interface AuditLogItem {
  id: number;
  user_id: number | null;
  username_snapshot: string;
  actor_name: string;
  module: string;
  entity_type: string;
  entity_id: string;
  action: string;
  reference_no: string;
  result: string;
  summary_bn: string;
  summary_en: string;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
}

export interface SecurityEventItem {
  id: number;
  event_type: string;
  user_id: number | null;
  username_attempted: string;
  result: string;
  detail_bn: string;
  detail_en: string;
  created_at: string;
}

export interface PaginatedList<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}

async function req<T>(url: string, init?: RequestInit, skipAuthNotify = false): Promise<T> {
  const res = await apiFetch(url, {
    ...init,
    headers: buildAuthHeaders(init?.headers),
  });
  let body: { ok: true; data: T } | { ok: false; error: ApiErrorPayload };
  try {
    body = await res.json();
  } catch {
    if (!skipAuthNotify) {
      notifyAuthError(res.status, res.status === 423 ? 'SESSION_LOCKED' : 'UNAUTHORIZED');
    }
    const contentType = res.headers.get('content-type') || '';
    const isMissingApi = contentType.includes('text/html') || res.status === 404 || res.status === 405;
    throw new ClientApiError({
      code: isMissingApi ? 'BACKEND_UNREACHABLE' : 'PARSE_ERROR',
      message_bn: isMissingApi
        ? 'ব্যাকএন্ড সার্ভার (Express + SQLite) পাওয়া যায়নি। শুধু স্ট্যাটিক হোস্টিংয়ে (যেমন: Vercel) /api চালু থাকে না—সার্ভারসহ হোস্টিং ব্যবহার করুন।'
        : 'সার্ভারের উত্তর পড়া যায়নি।',
      message_en: isMissingApi
        ? 'Backend API server (Express + SQLite) is not running on this host. Static-only deployments like Vercel cannot run server.ts.'
        : 'Failed to parse server response.',
    });
  }
  if (!res.ok || !body.ok) {
    const err = !body.ok
      ? body.error
      : {
          code: 'HTTP_ERROR',
          message_bn: 'অনুরোধ ব্যর্থ হয়েছে।',
          message_en: `Request failed (${res.status})`,
        };
    if (!skipAuthNotify) {
      notifyAuthError(res.status, err.code);
    }
    throw new ClientApiError(err);
  }
  return body.data;
}

export const phase6Api = {
  getAuthStatus: () => req<AuthStatus>('/api/auth/status', undefined, true),

  enrollOwner: (payload: {
    full_name: string;
    username: string;
    password: string;
    confirm_password: string;
    phone?: string;
  }) =>
    req<{
      token: string;
      expires_at: string;
      user: AuthUser;
      permissions: string[];
      recovery_codes: string[];
    }>('/api/auth/enroll-owner', { method: 'POST', body: JSON.stringify(payload) }, true),

  login: (username: string, password: string) =>
    req<LoginPayload>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }, true),

  recoverAccount: (payload: {
    username: string;
    recovery_code: string;
    new_password: string;
    confirm_password: string;
  }) => req<{ recovered: boolean }>('/api/auth/recover', { method: 'POST', body: JSON.stringify(payload) }, true),

  getMe: () => req<MePayload>('/api/auth/me', undefined, true),

  logout: () => req<{ logged_out: boolean }>('/api/auth/logout', { method: 'POST' }, true),

  lockSession: () => req<{ is_locked: boolean }>('/api/auth/lock', { method: 'POST' }, true),

  unlockSession: (password: string) =>
    req<{ is_locked: boolean }>('/api/auth/unlock', { method: 'POST', body: JSON.stringify({ password }) }, true),

  reauth: (password: string) =>
    req<{ reauthenticated: boolean; last_reauth_at: string }>(
      '/api/auth/reauth',
      { method: 'POST', body: JSON.stringify({ password }) },
      true
    ),

  changePassword: (payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }) => req<{ changed: boolean }>('/api/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),

  regenerateRecoveryCodes: () =>
    req<{ recovery_codes: string[]; total: number }>('/api/auth/recovery-codes/regenerate', { method: 'POST' }),

  getUserPreferences: () => req<UserPreferences>('/api/user-preferences'),

  updateUserPreferences: (patch: Partial<UserPreferences>) =>
    req<UserPreferences>('/api/user-preferences', { method: 'PUT', body: JSON.stringify(patch) }),

  listUsers: (params?: { q?: string; status?: string; role_id?: number; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.status) qs.set('status', params.status);
    if (params?.role_id) qs.set('role_id', String(params.role_id));
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    const qStr = qs.toString();
    return req<PaginatedList<AuthUser>>(`/api/users${qStr ? `?${qStr}` : ''}`);
  },

  getUserDetail: (id: number) =>
    req<{
      user: AuthUser;
      recent_activity: Array<{
        id: number;
        module: string;
        action: string;
        reference_no: string;
        result: string;
        summary_bn: string;
        summary_en: string;
        created_at: string;
      }>;
      login_history: Array<{
        id: number;
        action: string;
        result: string;
        summary_bn: string;
        summary_en: string;
        created_at: string;
      }>;
    }>(`/api/users/${id}`),

  createUser: (payload: {
    full_name: string;
    username: string;
    phone?: string;
    role_id: number;
    password: string;
    must_change_password?: boolean;
  }) => req<AuthUser>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),

  updateUser: (
    id: number,
    patch: {
      full_name?: string;
      phone?: string;
      role_id?: number;
      status?: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
      must_change_password?: boolean;
    }
  ) => req<AuthUser>(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),

  resetUserPassword: (id: number, new_password: string) =>
    req<{ reset: boolean; sessions_revoked: number }>(`/api/users/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ new_password }),
    }),

  unlockUser: (id: number) => req<AuthUser>(`/api/users/${id}/unlock`, { method: 'POST' }),

  listPermissions: () => req<PermissionItem[]>('/api/permissions'),

  listRoles: () => req<RoleItem[]>('/api/roles'),

  getRoleMembers: (id: number) =>
    req<Array<{ id: number; full_name: string; username: string; status: string; last_login_at: string | null }>>(
      `/api/roles/${id}/members`
    ),

  createRole: (payload: {
    name_bn: string;
    name_en: string;
    description_bn?: string;
    description_en?: string;
    permission_keys: string[];
  }) => req<RoleItem>('/api/roles', { method: 'POST', body: JSON.stringify(payload) }),

  updateRole: (
    id: number,
    patch: {
      name_bn?: string;
      name_en?: string;
      description_bn?: string;
      description_en?: string;
      is_active?: boolean;
    }
  ) => req<RoleItem>(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),

  updateRolePermissions: (id: number, permission_keys: string[]) =>
    req<RoleItem>(`/api/roles/${id}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permission_keys }),
    }),

  deleteRole: (id: number) => req<{ deleted: boolean }>(`/api/roles/${id}`, { method: 'DELETE' }),

  searchAuditLogs: (params: {
    date_from?: string;
    date_to?: string;
    user_id?: number;
    module?: string;
    action?: string;
    result?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v));
    });
    const qStr = qs.toString();
    return req<PaginatedList<AuditLogItem>>(`/api/audit-logs/search${qStr ? `?${qStr}` : ''}`);
  },

  exportAuditLogsCsv: (params: {
    date_from?: string;
    date_to?: string;
    module?: string;
    result?: string;
    q?: string;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v));
    });
    const qStr = qs.toString();
    return downloadWithAuth(`/api/audit-logs/export${qStr ? `?${qStr}` : ''}`, 'OTS_Audit_Logs.csv');
  },

  listSecurityEvents: (limit = 100) => req<SecurityEventItem[]>(`/api/security-events?limit=${limit}`),

  getSystemSettings: () => req<SystemSettings>('/api/system-settings'),

  updateSystemSettings: (patch: Partial<Omit<SystemSettings, 'id' | 'business_logo_path' | 'auto_lock_enabled' | 'show_logo_on_invoice' | 'show_contact_on_invoice' | 'show_customer_on_invoice'> & {
    auto_lock_enabled?: boolean;
    show_logo_on_invoice?: boolean;
    show_contact_on_invoice?: boolean;
    show_customer_on_invoice?: boolean;
  }>) => req<SystemSettings>('/api/system-settings', { method: 'PUT', body: JSON.stringify(patch) }),

  uploadBusinessLogo: (image_base64: string) =>
    req<{ file_name: string }>('/api/settings/business/logo', {
      method: 'POST',
      body: JSON.stringify({ image_base64 }),
    }),

  removeBusinessLogo: () =>
    req<{ removed: boolean }>('/api/settings/business/logo', {
      method: 'DELETE',
    }),
};
