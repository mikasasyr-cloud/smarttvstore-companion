import type { SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { createMockSchema, loadTestSqlJs } from '../db/queries/mockDb';
import { listAppUsers } from '../db/queries/users';
import {
  authenticateAppUser,
  derivePbkdf2Sha256,
  verifyAdminPasswordForDelete,
  verifyDesktopPbkdf2Password,
} from './passwordVerifier';
import { pbkdf2Sha256Fallback } from './pbkdf2';

let SQL: SqlJsStatic;

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

beforeAll(async () => {
  SQL = await loadTestSqlJs();
});

describe('Desktop PBKDF2-SHA256 authentication & roles', () => {
  it('matches RFC test vector in both WebCrypto and pure-TS PBKDF2 fallback', async () => {
    const passBytes = new TextEncoder().encode('password');
    const saltBytes = new TextEncoder().encode('salt');
    const expectedHex = '120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b';

    const fallback = pbkdf2Sha256Fallback(passBytes, saltBytes, 1, 32);
    const derived = await derivePbkdf2Sha256('password', saltBytes, 1, 32);

    const toHex = (arr: Uint8Array) =>
      Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');

    expect(toHex(fallback)).toBe(expectedHex);
    expect(toHex(derived)).toBe(expectedHex);
  });

  it('verifies Desktop PBKDF2-SHA256 format and enforces Admin/Operator/Viewer/Disabled rules', async () => {
    const saltBytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) saltBytes[i] = i + 1;
    const saltB64 = toBase64(saltBytes);
    const derived = await derivePbkdf2Sha256('StoreTest#Pass', saltBytes, 1000, 32);
    const storedHash = `PBKDF2-SHA256:1000:${toBase64(derived)}`;

    expect(await verifyDesktopPbkdf2Password('StoreTest#Pass', storedHash, saltB64)).toBe(true);
    expect(await verifyDesktopPbkdf2Password('WrongPass', storedHash, saltB64)).toBe(false);
    expect(await verifyDesktopPbkdf2Password('StoreTest#Pass', 'BAD_FORMAT', saltB64)).toBe(false);

    const db = new SQL.Database();
    createMockSchema(db);
    db.run(
      `INSERT INTO AppUsers (UserName, PasswordHash, PasswordSalt, UserRole, FailedAttempts, LockoutUntil) VALUES
        ('manager', ?, ?, 'Admin', 0, NULL),
        ('staff1', ?, ?, 'Operator', 0, NULL),
        ('guest1', ?, ?, 'Viewer', 0, NULL),
        ('olduser', ?, ?, 'Admin', 0, '9999-12-31 00:00:00')`,
      [storedHash, saltB64, storedHash, saltB64, storedHash, saltB64, storedHash, saltB64],
    );

    const users = listAppUsers(db);
    expect(users).toHaveLength(4);
    expect(users.find((u) => u.userName === 'olduser')?.isDisabled).toBe(true);

    const adminRes = await authenticateAppUser(db, 'MANAGER', 'StoreTest#Pass');
    expect(adminRes.ok).toBe(true);
    if (adminRes.ok) expect(adminRes.user.userRole).toBe('Admin');

    const opRes = await authenticateAppUser(db, 'staff1', 'StoreTest#Pass');
    expect(opRes.ok).toBe(true);
    if (opRes.ok) expect(opRes.user.userRole).toBe('Operator');

    const viewerRes = await authenticateAppUser(db, 'guest1', 'StoreTest#Pass');
    expect(viewerRes.ok).toBe(true);
    if (viewerRes.ok) expect(viewerRes.user.userRole).toBe('Viewer');

    const wrongRes = await authenticateAppUser(db, 'staff1', 'Invalid');
    expect(wrongRes).toEqual({ ok: false, reason: 'INVALID_CREDENTIALS' });

    const disabledRes = await authenticateAppUser(db, 'olduser', 'StoreTest#Pass');
    expect(disabledRes).toEqual({ ok: false, reason: 'ACCOUNT_DISABLED' });

    // Admin password verification gate for DB deletion
    expect(await verifyAdminPasswordForDelete(db, 'manager', '')).toBe(false);
    expect(await verifyAdminPasswordForDelete(db, 'manager', 'WrongPass')).toBe(false);
    expect(await verifyAdminPasswordForDelete(db, 'staff1', 'StoreTest#Pass')).toBe(false);
    expect(await verifyAdminPasswordForDelete(db, 'olduser', 'StoreTest#Pass')).toBe(false);
    expect(await verifyAdminPasswordForDelete(db, 'manager', 'StoreTest#Pass')).toBe(true);

    db.close();
  });
});
