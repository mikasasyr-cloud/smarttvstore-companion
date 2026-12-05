import { DEFAULT_OWNER_PIN_HASH, hashSaltedPin } from './sha256';

const CUSTOM_PIN_HASH_KEY = 'stvs_owner_pin_hash_v1';
const AUTO_LOCK_KEY = 'stvs_auto_lock_v1';
const PIN_LOCKOUT_KEY = 'stvs_pin_lockout_v1';

export interface PinLockoutState {
  failedAttempts: number;
  lockedUntilMs: number;
  isLockedOut: boolean;
  remainingSeconds: number;
}

function getStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function getActivePinHash(): string {
  const custom = getStorage()?.getItem(CUSTOM_PIN_HASH_KEY);
  return custom && /^[a-f0-9]{64}$/i.test(custom) ? custom.toLowerCase() : DEFAULT_OWNER_PIN_HASH;
}

export function hasCustomPin(): boolean {
  const custom = getStorage()?.getItem(CUSTOM_PIN_HASH_KEY);
  return Boolean(custom && /^[a-f0-9]{64}$/i.test(custom));
}

export async function verifyOwnerPin(pin: string): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  const computed = await hashSaltedPin(pin);
  return computed === getActivePinHash();
}

export async function setCustomOwnerPin(newPin: string): Promise<void> {
  if (!isValidPinFormat(newPin)) {
    throw new Error('PIN must be exactly 4 digits.');
  }
  const hash = await hashSaltedPin(newPin);
  getStorage()?.setItem(CUSTOM_PIN_HASH_KEY, hash);
}

export function resetCustomOwnerPin(): void {
  getStorage()?.removeItem(CUSTOM_PIN_HASH_KEY);
}

export function getAutoLockOnBackground(): boolean {
  const raw = getStorage()?.getItem(AUTO_LOCK_KEY);
  return raw === null || raw === undefined ? true : raw === 'true';
}

export function setAutoLockOnBackground(enabled: boolean): void {
  getStorage()?.setItem(AUTO_LOCK_KEY, enabled ? 'true' : 'false');
}

function readRawLockout(): { failedAttempts: number; lockedUntilMs: number } {
  const raw = getStorage()?.getItem(PIN_LOCKOUT_KEY);
  if (!raw) return { failedAttempts: 0, lockedUntilMs: 0 };
  try {
    const parsed = JSON.parse(raw) as { failedAttempts?: number; lockedUntilMs?: number };
    return {
      failedAttempts: Number(parsed.failedAttempts ?? 0),
      lockedUntilMs: Number(parsed.lockedUntilMs ?? 0),
    };
  } catch {
    return { failedAttempts: 0, lockedUntilMs: 0 };
  }
}

export function getPinLockoutState(nowMs = Date.now()): PinLockoutState {
  const { failedAttempts, lockedUntilMs } = readRawLockout();
  const diffMs = lockedUntilMs - nowMs;
  const isLockedOut = diffMs > 0;
  const remainingSeconds = isLockedOut ? Math.ceil(diffMs / 1000) : 0;
  return { failedAttempts, lockedUntilMs, isLockedOut, remainingSeconds };
}

export function recordFailedPinAttempt(nowMs = Date.now()): PinLockoutState {
  const prev = readRawLockout();
  const failedAttempts = prev.failedAttempts + 1;
  let durationMs = 0;

  if (failedAttempts >= 10) {
    durationMs = 15 * 60 * 1000;
  } else if (failedAttempts === 8) {
    durationMs = 5 * 60 * 1000;
  } else if (failedAttempts === 5) {
    durationMs = 30 * 1000;
  }

  const lockedUntilMs = durationMs > 0 ? nowMs + durationMs : prev.lockedUntilMs;
  getStorage()?.setItem(PIN_LOCKOUT_KEY, JSON.stringify({ failedAttempts, lockedUntilMs }));
  return getPinLockoutState(nowMs);
}

export function resetPinLockout(): void {
  getStorage()?.removeItem(PIN_LOCKOUT_KEY);
}
