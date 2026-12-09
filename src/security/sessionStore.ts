import { normalizeUserRole } from '../db/queries/users';
import type { AuthSession } from '../db/types';

const SESSION_KEY = 'stvs_auth_session_v1';
const REAUTH_REOPEN_KEY = 'stvs_reauth_reopen_v1';
const REVOKED_NOTICE_KEY = 'stvs_session_revoked_notice_v1';

export interface SessionRevokedNotice {
  messageAr: string;
  messageEn: string;
}

let inMemoryRevokedNotice: SessionRevokedNotice | null = null;

function getSessionStorage(): Storage | null {
  try {
    return typeof globalThis.sessionStorage !== 'undefined' ? globalThis.sessionStorage : null;
  } catch {
    return null;
  }
}

function getLocalStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function parseStoredSession(raw: string | null): AuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed.userName || !parsed.role) return null;
    return {
      userName: parsed.userName,
      role: normalizeUserRole(parsed.role),
      isPrivacyLocked: Boolean(parsed.isPrivacyLocked),
      token: typeof parsed.token === 'string' ? parsed.token : undefined,
      tokenExpiresAtUtc:
        typeof parsed.tokenExpiresAtUtc === 'string' ? parsed.tokenExpiresAtUtc : undefined,
    };
  } catch {
    return null;
  }
}

export function setSessionRevokedNotice(notice: SessionRevokedNotice | null): void {
  inMemoryRevokedNotice = notice;
  const ss = getSessionStorage();
  if (!notice) {
    ss?.removeItem(REVOKED_NOTICE_KEY);
    return;
  }
  ss?.setItem(REVOKED_NOTICE_KEY, JSON.stringify(notice));
}

export function getSessionRevokedNotice(): SessionRevokedNotice | null {
  if (inMemoryRevokedNotice) return inMemoryRevokedNotice;
  const raw = getSessionStorage()?.getItem(REVOKED_NOTICE_KEY) ?? null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SessionRevokedNotice>;
    if (typeof parsed.messageAr === 'string' && typeof parsed.messageEn === 'string') {
      return { messageAr: parsed.messageAr, messageEn: parsed.messageEn };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadAuthSession(): AuthSession | null {
  if (getReauthOnReopen()) return null;
  const local = getLocalStorage();
  const fromLocal = parseStoredSession(local?.getItem(SESSION_KEY) ?? null);
  if (fromLocal) return fromLocal;

  const legacy = parseStoredSession(getSessionStorage()?.getItem(SESSION_KEY) ?? null);
  if (legacy && local) {
    local.setItem(SESSION_KEY, JSON.stringify(legacy));
    getSessionStorage()?.removeItem(SESSION_KEY);
  }
  return legacy;
}

export function saveAuthSession(session: AuthSession | null): void {
  const local = getLocalStorage();
  const legacySession = getSessionStorage();
  if (!session) {
    local?.removeItem(SESSION_KEY);
    legacySession?.removeItem(SESSION_KEY);
    return;
  }
  setSessionRevokedNotice(null);
  local?.setItem(SESSION_KEY, JSON.stringify(session));
  legacySession?.removeItem(SESSION_KEY);
}

export function hasActiveServerToken(session: AuthSession | null): boolean {
  if (!session?.token) return false;
  if (!session.tokenExpiresAtUtc) return true;
  const expMs = Date.parse(session.tokenExpiresAtUtc);
  return Number.isFinite(expMs) && expMs > Date.now();
}

export function getReauthOnReopen(): boolean {
  return getLocalStorage()?.getItem(REAUTH_REOPEN_KEY) === 'true';
}

export function setReauthOnReopen(enabled: boolean): void {
  getLocalStorage()?.setItem(REAUTH_REOPEN_KEY, enabled ? 'true' : 'false');
}
