import { getSessionToken } from './auth-token';
import { ClientApiError } from './api';
import { apiFetch } from './api-transport';

export interface AppReleaseInfo {
  app: string;
  edition: string;
  version: string;
  phase: number;
  identifier: string;
  developer_bn: string;
  developer_en: string;
  slogan_bn: string;
  schema_version: number;
  offline_only: boolean;
  timezone: string;
  supported_os: string;
  signing_status: 'unsigned' | 'signed';
}

export interface DesktopDiagnostics {
  release: AppReleaseInfo;
  database: {
    schema_version: number;
    integrity_status: string;
    journal_mode: string;
    foreign_keys: boolean;
    file_size_bytes: number;
    migration_count: number;
    latest_migration: string | null;
    table_count: number;
  };
  backups: {
    directory_exists: boolean;
    file_count: number;
    total_size_bytes: number;
  };
  runtime: {
    node_version: string;
    platform: string;
    arch: string;
    offline_mode: true;
    server_time_iso: string;
  };
}

export interface UpdateVerificationResult {
  valid: boolean;
  can_upgrade: boolean;
  current_version: string;
  candidate_version: string;
  current_schema_version: number;
  target_schema_version: number;
  migration_required: boolean;
  checksum_verified: boolean;
  signature_status: 'unsigned_manual_checksum';
  issues_bn: string[];
  issues_en: string[];
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getSessionToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await apiFetch(url, { ...init, headers });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    const errPayload = json?.error ?? {
      code: 'REQUEST_FAILED',
      message_bn: 'অনুরোধ সম্পন্ন করা যায়নি।',
      message_en: 'Request failed.',
    };
    throw new ClientApiError(errPayload);
  }
  return json.data as T;
}

export const phase7Api = {
  getVersion: () => req<AppReleaseInfo>('/api/system/version'),
  getDiagnostics: () => req<DesktopDiagnostics>('/api/system/diagnostics'),
  verifyUpdate: (payload: {
    app_identifier: string;
    version: string;
    min_schema_version?: number;
    target_schema_version: number;
    sha256: string;
    expected_sha256?: string;
    release_date?: string;
    notes?: string;
  }) =>
    req<UpdateVerificationResult>('/api/system/verify-update', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
