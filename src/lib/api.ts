import type {
  ApiErrorPayload,
  AuditLogRow,
  BackupRecord,
  BusinessProfile,
  DashboardSummary,
  DocType,
  DocumentSequence,
  IntegrityReport,
  Language,
  NumeralFormat,
  SetupWizardPayload,
  ThemeMode,
} from '../types/app';

import { apiFetch } from './api-transport';
import { buildAuthHeaders, notifyAuthError } from './auth-token';

export class ClientApiError extends Error {
  public readonly payload: ApiErrorPayload;

  constructor(payload: ApiErrorPayload) {
    super(payload.message_en);
    this.name = 'ClientApiError';
    this.payload = payload;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await apiFetch(url, {
    ...options,
    headers: buildAuthHeaders(options?.headers),
  });

  let body: { ok: true; data: T } | { ok: false; error: ApiErrorPayload };
  try {
    body = await res.json();
  } catch {
    if (res.status === 401 || res.status === 423) {
      notifyAuthError(res.status, res.status === 423 ? 'SESSION_LOCKED' : 'UNAUTHORIZED');
    }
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
          message_en: `Request failed with status ${res.status}`,
        };
    notifyAuthError(res.status, errPayload.code);
    throw new ClientApiError(errPayload);
  }

  return body.data;
}

export const api = {
  getBootstrap: () => request<DashboardSummary>('/api/bootstrap'),

  getProfile: () => request<BusinessProfile>('/api/profile'),

  completeSetup: (payload: SetupWizardPayload) =>
    request<BusinessProfile>('/api/setup/complete', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProfile: (payload: Partial<SetupWizardPayload>) =>
    request<BusinessProfile>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  updatePreferences: (payload: {
    default_language?: Language;
    numeral_format?: NumeralFormat;
    theme?: ThemeMode;
  }) =>
    request<BusinessProfile>('/api/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getSequences: () => request<DocumentSequence[]>('/api/sequences'),

  updateSequence: (payload: {
    doc_type: DocType;
    prefix: string;
    padding: number;
    include_year: boolean;
  }) =>
    request<DocumentSequence[]>('/api/sequences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  runIntegrityCheck: () => request<IntegrityReport>('/api/system/integrity'),

  getAuditLogs: (limit = 50) => request<AuditLogRow[]>(`/api/audit-logs?limit=${limit}`),

  listBackups: () => request<BackupRecord[]>('/api/backups'),

  createBackup: (note: string) =>
    request<BackupRecord>('/api/backups', {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
};
