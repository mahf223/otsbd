import { useEffect, useState } from 'react';
import { getBackendMode, resolveBrowserAssetUrl } from '../lib/api-transport';

/**
 * Resolves an `/api/...` image URL so it works identically against the real
 * Express server and the in-browser SQLite + IndexedDB backend (where assets
 * are converted to `data:` URLs).
 */
export function useAssetUrl(apiUrl: string | null | undefined): string {
  const [resolved, setResolved] = useState<string>(() => {
    if (!apiUrl) return '';
    return getBackendMode() === 'server' ? apiUrl : '';
  });

  useEffect(() => {
    if (!apiUrl) {
      setResolved('');
      return;
    }
    if (getBackendMode() === 'server') {
      setResolved(apiUrl);
      return;
    }
    let cancelled = false;
    void resolveBrowserAssetUrl(apiUrl).then((url) => {
      if (!cancelled) {
        setResolved(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [apiUrl]);

  return resolved;
}
