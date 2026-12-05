import { DEFAULT_OWNER_PIN_HASH, hashSaltedPin } from './sha256';

const CUSTOM_PIN_HASH_KEY = 'stvs_owner_pin_hash_v1';
const AUTO_LOCK_KEY = 'stvs_auto_lock_v1';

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
  const storage = getStorage();
  const custom = storage?.getItem(CUSTOM_PIN_HASH_KEY);
  return custom && /^[a-f0-9]{64}$/i.test(custom) ? custom.toLowerCase() : DEFAULT_OWNER_PIN_HASH;
}

export function hasCustomPin(): boolean {
  const storage = getStorage();
  const custom = storage?.getItem(CUSTOM_PIN_HASH_KEY);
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
