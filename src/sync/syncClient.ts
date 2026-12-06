import { isMixedContentBlocked, normalizeServerUrl } from './syncConfig';
import type {
  ApiErrorShape,
  EncryptedFinanceBundleRecord,
  ServerLoginResponse,
  ServerPingResponse,
  StockAdjustRequest,
  StockAdjustResponse,
} from './types';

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
  if (clearSessionOn401 && res.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('stvs:unauthorized'));
  }
  try {
    const body = (await res.json()) as Partial<ApiErrorShape>;
    return new SyncApiError(
      res.status,
      body.errorCode ?? `HTTP_${res.status}`,
      body.messageAr ?? `خطأ من السيرفر (${res.status})`,
      body.messageEn ?? `Server error (${res.status})`,
    );
  } catch {
    return new SyncApiError(
      res.status,
      `HTTP_${res.status}`,
      `خطأ من السيرفر (${res.status})`,
      `Server error (${res.status})`,
    );
  }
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
    return { kind: 'OK', data: (await res.json()) as ServerLoginResponse };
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
