const SYNC_URL_KEY = 'stvs_sync_server_url_v1';

function getStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function normalizeServerUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return trimmed;
}

export function getSyncServerUrl(): string {
  return getStorage()?.getItem(SYNC_URL_KEY) ?? '';
}

export function setSyncServerUrl(url: string): string {
  const normalized = normalizeServerUrl(url);
  if (!normalized) {
    getStorage()?.removeItem(SYNC_URL_KEY);
    return '';
  }
  getStorage()?.setItem(SYNC_URL_KEY, normalized);
  return normalized;
}

export function isMixedContentBlocked(serverUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location?.protocol === 'https:' &&
    /^http:\/\//i.test(serverUrl.trim())
  );
}
