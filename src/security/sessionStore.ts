import type { AuthSession } from '../db/types';

const SESSION_KEY = 'stvs_auth_session_v1';
const REAUTH_REOPEN_KEY = 'stvs_reauth_reopen_v1';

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

export function loadAuthSession(): AuthSession | null {
  if (getReauthOnReopen()) return null;
  const raw = getSessionStorage()?.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed.userName || !parsed.role) return null;
    return {
      userName: parsed.userName,
      role: parsed.role,
      isPrivacyLocked: Boolean(parsed.isPrivacyLocked),
      token: typeof parsed.token === 'string' ? parsed.token : undefined,
      tokenExpiresAtUtc:
        typeof parsed.tokenExpiresAtUtc === 'string' ? parsed.tokenExpiresAtUtc : undefined,
    };
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession | null): void {
  const storage = getSessionStorage();
  if (!storage) return;
  if (!session) {
    storage.removeItem(SESSION_KEY);
    return;
  }
  storage.setItem(SESSION_KEY, JSON.stringify(session));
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
