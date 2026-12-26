/**
 * In-memory session token store for OTS Business Desk.
 * Never persists raw session tokens to localStorage or sessionStorage.
 */

import { apiFetch } from './api-transport';

let inMemoryToken: string | null = null;
let authErrorListener: ((status: 401 | 423, code: string) => void) | null = null;

export function getSessionToken(): string | null {
  return inMemoryToken;
}

export function setSessionToken(token: string | null): void {
  inMemoryToken = token && token.trim() ? token.trim() : null;
}

export function setAuthErrorListener(
  listener: ((status: 401 | 423, code: string) => void) | null
): void {
  authErrorListener = listener;
}

export function notifyAuthError(status: number, code: string): void {
  if ((status === 401 || status === 423) && authErrorListener) {
    authErrorListener(status, code);
  }
}

export function buildAuthHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra ?? {});
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  return headers;
}

export async function downloadWithAuth(url: string, fallbackFileName: string): Promise<void> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await apiFetch(url, { headers });
  if (!res.ok) {
    let message = `Download failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error?.code) {
        notifyAuthError(res.status, json.error.code);
      }
      if (json?.error?.message_bn) {
        message = json.error.message_bn;
      } else if (json?.error?.message_en) {
        message = json.error.message_en;
      }
    } catch {
      notifyAuthError(res.status, res.status === 401 ? 'UNAUTHORIZED' : 'HTTP_ERROR');
    }
    throw new Error(message);
  }

  let fileName = fallbackFileName;
  const cd = res.headers.get('Content-Disposition');
  if (cd) {
    const match = /filename="?([^";]+)"?/i.exec(cd);
    if (match?.[1]) fileName = match[1];
  }

  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
}
