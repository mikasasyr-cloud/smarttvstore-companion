import { normalizeUserRole } from '../db/queries/users';
import { saveAuthSession, setSessionRevokedNotice } from '../security/sessionStore';
import { isMixedContentBlocked, normalizeServerUrl } from './syncConfig';
import type {
  ApiErrorShape,
  EncryptedCostsBundleRecord,
  EncryptedFinanceBundleRecord,
  EncryptedFinanceEnvelope,
  ServerLoginResponse,
  ServerPingResponse,
  StockAdjustRequest,
  StockAdjustResponse,
} from './types';

export const SYNC_DISABLED_MSG_AR = 'المزامنة متوقفة مؤقتاً من إعدادات السيرفر';
export const SYNC_DISABLED_MSG_EN = 'Sync is temporarily paused from server settings';
export const RATE_LIMITED_MSG_AR =
  'تم تجاوز عدد المحاولات المسموح به، يرجى الانتظار دقيقة ثم المحاولة مجدداً';
export const RATE_LIMITED_MSG_EN =
  'Too many attempts. Please wait a minute and try again.';
export const SESSION_REVOKED_MSG_AR =
  'انتهت صلاحية الجلسة أو تم إلغاؤها من السيرفر. يرجى تسجيل الدخول مجدداً.';
export const SESSION_REVOKED_MSG_EN =
  'Your session expired or was revoked by the server. Please sign in again.';

export class SyncApiError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly messageAr: string;
  readonly messageEn: string;

  constructor(status: number, errorCode: string, messageAr: string, messageEn: string) {
    super(messageEn);
    this.status = status;
    this.errorCode = errorCode;
    this.messageAr = messageAr;
    this.messageEn = messageEn;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parseApiError(res: Response, clearSessionOn401 = false): Promise<SyncApiError> {
  let body: Partial<ApiErrorShape> = {};
  try {
    body = ((await res.json()) as Partial<ApiErrorShape>) ?? {};
  } catch {
    body = {};
  }

  const rawCode = String(body.errorCode ?? '').trim().toUpperCase();

  if (res.status === 503 || rawCode === 'COMPANION_SYNC_DISABLED') {
    return new SyncApiError(
      res.status || 503,
      'COMPANION_SYNC_DISABLED',
      SYNC_DISABLED_MSG_AR,
      SYNC_DISABLED_MSG_EN,
    );
  }

  if (res.status === 429 || rawCode === 'RATE_LIMITED') {
    return new SyncApiError(
      res.status || 429,
      'RATE_LIMITED',
      RATE_LIMITED_MSG_AR,
      RATE_LIMITED_MSG_EN,
    );
  }

  if (clearSessionOn401 && res.status === 401) {
    const messageAr = body.messageAr?.trim() || SESSION_REVOKED_MSG_AR;
    const messageEn = body.messageEn?.trim() || SESSION_REVOKED_MSG_EN;
    saveAuthSession(null);
    setSessionRevokedNotice({ messageAr, messageEn });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('stvs:unauthorized'));
    }
    return new SyncApiError(401, body.errorCode ?? 'SESSION_REVOKED', messageAr, messageEn);
  }

  return new SyncApiError(
    res.status,
    body.errorCode ?? `HTTP_${res.status}`,
    body.messageAr ?? `خطأ من السيرفر (${res.status})`,
    body.messageEn ?? `Server error (${res.status})`,
  );
}

function buildNetworkError(baseUrl: string): SyncApiError {
  if (isMixedContentBlocked(baseUrl)) {
    return new SyncApiError(
      0,
      'MIXED_CONTENT',
      'حظر المتصفح الاتصال بـ HTTP من صفحة HTTPS. استخدم رابط HTTPS (مثل Tailscale) أو افتح التطبيق محلياً عبر HTTP.',
      'Browser blocked HTTP request from HTTPS origin (Mixed Content). Use an HTTPS URL (e.g. Tailscale) or local HTTP.',
    );
  }
  return new SyncApiError(
    0,
    'UNREACHABLE',
    'تعذّر الوصول إلى سيرفر المزامنة. تأكد من تشغيل البرنامج على الكمبيوتر واتصالك بنفس الشبكة.',
    'Sync server is unreachable. Verify Desktop sync is enabled and you are on the same network.',
  );
}

export async function pingSyncServer(rawUrl: string): Promise<ServerPingResponse> {
  const baseUrl = normalizeServerUrl(rawUrl);
  if (!baseUrl) {
    throw new SyncApiError(0, 'MISSING_URL', 'يرجى إدخال عنوان السيرفر أولاً.', 'Enter a server URL first.');
  }
  try {
    const res = await fetchWithTimeout(`${baseUrl}/api/companion/ping`, {}, 5000);
    if (!res.ok) throw await parseApiError(res);
    return (await res.json()) as ServerPingResponse;
  } catch (err) {
    if (err instanceof SyncApiError) throw err;
    throw buildNetworkError(baseUrl);
  }
}

export type ServerLoginAttemptResult =
  | { kind: 'OK'; data: ServerLoginResponse }
  | { kind: 'UNREACHABLE'; error: SyncApiError }
  | { kind: 'REJECTED'; error: SyncApiError };

export async function loginWithSyncServer(
  rawUrl: string,
  userName: string,
  password: string,
): Promise<ServerLoginAttemptResult> {
  const baseUrl = normalizeServerUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/companion/auth/login`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName, password }),
      },
      7000,
    );
    if (!res.ok) {
      return { kind: 'REJECTED', error: await parseApiError(res) };
    }
    const rawData = (await res.json()) as ServerLoginResponse;
    return {
      kind: 'OK',
      data: { ...rawData, role: normalizeUserRole(rawData.role) },
    };
  } catch (err) {
    const apiErr = err instanceof SyncApiError ? err : buildNetworkError(baseUrl);
    return { kind: 'UNREACHABLE', error: apiErr };
  }
}

export type DownloadDbResult =
  | { status: 'not_modified'; etag: string }
  | { status: 'downloaded'; bytes: Uint8Array; etag: string | null };

export async function downloadSanitizedDb(
  rawUrl: string,
  token: string,
  ifNoneMatch?: string,
): Promise<DownloadDbResult> {
  const baseUrl = normalizeServerUrl(rawUrl);
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  const cleanEtag = ifNoneMatch?.trim();
  if (cleanEtag) {
    headers['If-None-Match'] = cleanEtag;
  }

  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/companion/sync/db`,
      { headers },
      25000,
    );
    if (res.status === 304) {
      return {
        status: 'not_modified',
        etag: res.headers.get('ETag') ?? cleanEtag ?? '',
      };
    }
    if (!res.ok) throw await parseApiError(res, true);
    return {
      status: 'downloaded',
      bytes: new Uint8Array(await res.arrayBuffer()),
      etag: res.headers.get('ETag'),
    };
  } catch (err) {
    if (err instanceof SyncApiError) throw err;
    throw buildNetworkError(baseUrl);
  }
}

export async function fetchEncryptedCostsBundle(
  rawUrl: string,
  token: string,
  password: string,
): Promise<EncryptedCostsBundleRecord> {
  const baseUrl = normalizeServerUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/companion/sync/costs-encrypted`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      },
      15000,
    );
    if (!res.ok) throw await parseApiError(res, true);
    const raw = (await res.json()) as Record<string, unknown>;
    const envelope = (raw.costsBundle ??
      raw.financeBundle ??
      raw.bundle ??
      raw) as EncryptedFinanceEnvelope;
    const syncedAtUtc =
      typeof raw.syncedAtUtc === 'string' ? raw.syncedAtUtc : new Date().toISOString();
    return { costsBundle: envelope, syncedAtUtc };
  } catch (err) {
    if (err instanceof SyncApiError) throw err;
    throw buildNetworkError(baseUrl);
  }
}

export async function fetchEncryptedFinanceBundle(
  rawUrl: string,
  token: string,
  password: string,
): Promise<EncryptedFinanceBundleRecord> {
  const baseUrl = normalizeServerUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/companion/sync/finance-encrypted`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      },
      15000,
    );
    if (!res.ok) throw await parseApiError(res, true);
    return (await res.json()) as EncryptedFinanceBundleRecord;
  } catch (err) {
    if (err instanceof SyncApiError) throw err;
    throw buildNetworkError(baseUrl);
  }
}

export async function adjustPartStockOnServer(
  rawUrl: string,
  token: string,
  payload: StockAdjustRequest,
): Promise<StockAdjustResponse> {
  const baseUrl = normalizeServerUrl(rawUrl);
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/api/companion/inventory/adjust`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
      10000,
    );
    if (!res.ok) throw await parseApiError(res, true);
    return (await res.json()) as StockAdjustResponse;
  } catch (err) {
    if (err instanceof SyncApiError) throw err;
    throw buildNetworkError(baseUrl);
  }
}
