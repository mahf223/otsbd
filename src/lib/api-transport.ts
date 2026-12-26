/**
 * Dual-mode API transport:
 * - Automatically uses the real Express + SQLite server (`server.ts`) when reachable
 *   (AI Studio preview, Tauri, Electron, Render/Railway/VPS).
 * - Automatically falls back to the in-browser SQLite WASM + IndexedDB backend on
 *   static-only hosts like Vercel, GitHub Pages, Netlify, or offline PWA mode —
 *   giving every browser/business its own completely private fresh database with
 *   zero server setup and without touching window.fetch.
 */

type BackendMode = 'unknown' | 'server' | 'browser';

let mode: BackendMode = 'unknown';
let detectPromise: Promise<BackendMode> | null = null;
let browserModulePromise: Promise<typeof import('../browser-backend/index')> | null = null;

function loadBrowserBackend() {
  if (!browserModulePromise) {
    browserModulePromise = import('../browser-backend/index');
  }
  return browserModulePromise;
}

export function getBackendMode(): BackendMode {
  return mode;
}

export async function detectBackendMode(): Promise<BackendMode> {
  if (mode !== 'unknown') return mode;
  if (detectPromise) return detectPromise;

  detectPromise = (async () => {
    try {
      const probe = await window.fetch('/api/system/health', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const ct = probe.headers.get('content-type') || '';
      if (probe.ok && ct.includes('application/json')) {
        const json = await probe.json();
        if (json && json.ok === true) {
          mode = 'server';
          return mode;
        }
      }
    } catch {
      // Offline or unreachable Express server -> use local browser SQLite
    }
    mode = 'browser';
    return mode;
  })();

  return detectPromise;
}

export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const activeMode = await detectBackendMode();
  if (activeMode === 'browser') {
    const mod = await loadBrowserBackend();
    return mod.dispatchBrowserApi(input, init);
  }
  return window.fetch(input, init);
}

export async function resolveBrowserAssetUrl(apiUrl: string): Promise<string> {
  const activeMode = await detectBackendMode();
  if (activeMode === 'browser') {
    const mod = await loadBrowserBackend();
    const dataUrl = await mod.readBrowserAssetDataUrl(apiUrl);
    return dataUrl || '';
  }
  return apiUrl;
}
