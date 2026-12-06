import type { Database } from 'sql.js';
import { getAppUserByName, listAppUsers } from '../db/queries/users';
import type { AppUserRecord } from '../db/types';
import { pbkdf2Sha256Fallback } from './pbkdf2';

const ALGORITHM_TAG = 'PBKDF2-SHA256';

export function base64ToBytes(base64: string): Uint8Array | null {
  try {
    const clean = base64.trim();
    if (!clean) return null;
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function fixedTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function derivePbkdf2Sha256(
  password: string,
  saltBytes: Uint8Array,
  iterations: number,
  keyLengthBytes: number,
): Promise<Uint8Array> {
  const passwordBytes = new TextEncoder().encode(password);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    try {
      const key = await globalThis.crypto.subtle.importKey(
        'raw',
        passwordBytes,
        'PBKDF2',
        false,
        ['deriveBits'],
      );
      const bits = await globalThis.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes as BufferSource,
          iterations,
          hash: 'SHA-256',
        },
        key,
        keyLengthBytes * 8,
      );
      return new Uint8Array(bits);
    } catch {
      return pbkdf2Sha256Fallback(passwordBytes, saltBytes, iterations, keyLengthBytes);
    }
  }
  return pbkdf2Sha256Fallback(passwordBytes, saltBytes, iterations, keyLengthBytes);
}

export async function verifyDesktopPbkdf2Password(
  password: string,
  storedHash: string,
  storedSalt: string,
): Promise<boolean> {
  if (!password.trim() || !storedHash.trim() || !storedSalt.trim()) {
    return false;
  }

  const parts = storedHash.trim().split(':');
  if (parts.length !== 3 || parts[0] !== ALGORITHM_TAG) {
    return false;
  }

  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations <= 0) {
    return false;
  }

  const saltBytes = base64ToBytes(storedSalt);
  const expectedHashBytes = base64ToBytes(parts[2]);
  if (!saltBytes || !expectedHashBytes || expectedHashBytes.length === 0) {
    return false;
  }

  const actualHashBytes = await derivePbkdf2Sha256(
    password,
    saltBytes,
    iterations,
    expectedHashBytes.length,
  );
  return fixedTimeEquals(actualHashBytes, expectedHashBytes);
}

export type AuthLoginResult =
  | { ok: true; user: AppUserRecord }
  | { ok: false; reason: 'INVALID_CREDENTIALS' | 'ACCOUNT_DISABLED' };

export async function authenticateAppUser(
  db: Database,
  userName: string,
  password: string,
): Promise<AuthLoginResult> {
  const user = getAppUserByName(db, userName);
  if (!user) {
    return { ok: false, reason: 'INVALID_CREDENTIALS' };
  }
  if (user.isDisabled) {
    return { ok: false, reason: 'ACCOUNT_DISABLED' };
  }
  const matches = await verifyDesktopPbkdf2Password(
    password,
    user.passwordHash,
    user.passwordSalt,
  );
  if (!matches) {
    return { ok: false, reason: 'INVALID_CREDENTIALS' };
  }
  return { ok: true, user };
}

export async function verifyAdminPasswordForDelete(
  db: Database,
  adminUserName: string,
  password: string,
): Promise<boolean> {
  if (!password.trim()) return false;
  const preferred = getAppUserByName(db, adminUserName);
  if (preferred) {
    if (preferred.userRole !== 'Admin' || preferred.isDisabled) {
      return false;
    }
    return verifyDesktopPbkdf2Password(
      password,
      preferred.passwordHash,
      preferred.passwordSalt,
    );
  }
  const admins = listAppUsers(db).filter((u) => u.userRole === 'Admin' && !u.isDisabled);
  for (const admin of admins) {
    const ok = await verifyDesktopPbkdf2Password(
      password,
      admin.passwordHash,
      admin.passwordSalt,
    );
    if (ok) return true;
  }
  return false;
}
