const SYNC_URL_KEY = 'stvs_sync_server_url_v1';
const SYNC_ETAG_KEY = 'stvs_sync_db_etag_v1';
const SYNC_CHECKED_AT_KEY = 'stvs_sync_last_checked_v1';
const AUTO_SYNC_ENABLED_KEY = 'stvs_auto_sync_enabled_v1';
const AUTO_SYNC_INTERVAL_KEY = 'stvs_auto_sync_interval_sec_v1';

export type AutoSyncIntervalSec = 15 | 20 | 30 | 60;
export const AUTO_SYNC_INTERVAL_OPTIONS: readonly AutoSyncIntervalSec[] = [15, 20, 30, 60];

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
  const previous = getSyncServerUrl();
  const normalized = normalizeServerUrl(url);
  if (!normalized) {
    getStorage()?.removeItem(SYNC_URL_KEY);
    if (previous) {
      clearSyncDbEtag();
      setLastSyncCheckedAt(null);
    }
    return '';
  }
  if (previous && previous !== normalized) {
    clearSyncDbEtag();
    setLastSyncCheckedAt(null);
  }
  getStorage()?.setItem(SYNC_URL_KEY, normalized);
  return normalized;
}

export function getSyncDbEtag(): string {
  return getStorage()?.getItem(SYNC_ETAG_KEY) ?? '';
}

export function setSyncDbEtag(etag: string | null): void {
  const clean = etag?.trim();
  if (!clean) {
    getStorage()?.removeItem(SYNC_ETAG_KEY);
    return;
  }
  getStorage()?.setItem(SYNC_ETAG_KEY, clean);
}

export function clearSyncDbEtag(): void {
  getStorage()?.removeItem(SYNC_ETAG_KEY);
}

export function getLastSyncCheckedAt(): string {
  return getStorage()?.getItem(SYNC_CHECKED_AT_KEY) ?? '';
}

export function setLastSyncCheckedAt(iso: string | null): void {
  const clean = iso?.trim();
  if (!clean) {
    getStorage()?.removeItem(SYNC_CHECKED_AT_KEY);
    return;
  }
  getStorage()?.setItem(SYNC_CHECKED_AT_KEY, clean);
}

export function isMixedContentBlocked(serverUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location?.protocol === 'https:' &&
    /^http:\/\//i.test(serverUrl.trim())
  );
}

export function getAutoSyncEnabled(): boolean {
  return getStorage()?.getItem(AUTO_SYNC_ENABLED_KEY) !== 'false';
}

export function setAutoSyncEnabled(enabled: boolean): void {
  getStorage()?.setItem(AUTO_SYNC_ENABLED_KEY, enabled ? 'true' : 'false');
}

export function getAutoSyncIntervalSec(): AutoSyncIntervalSec {
  const raw = Number(getStorage()?.getItem(AUTO_SYNC_INTERVAL_KEY));
  if (raw === 15 || raw === 20 || raw === 30 || raw === 60) {
    return raw;
  }
  return 20;
}

export function setAutoSyncIntervalSec(sec: AutoSyncIntervalSec): void {
  getStorage()?.setItem(AUTO_SYNC_INTERVAL_KEY, String(sec));
}
