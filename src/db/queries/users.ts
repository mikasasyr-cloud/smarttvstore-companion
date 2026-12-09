import type { Database } from 'sql.js';
import { queryAll, queryOne } from '../sqliteEngine';
import type { AppUserRecord, UserRoleKind } from '../types';

export function normalizeUserRole(raw: unknown): UserRoleKind {
  const val = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (val === 'admin' || val === 'manager') return 'Admin';
  if (val === 'viewer') return 'Viewer';
  if (val === 'repairtechnician') return 'RepairTechnician';
  return 'Operator';
}

function isAccountDisabled(lockoutUntil: string | null): boolean {
  if (!lockoutUntil) return false;
  return lockoutUntil.trim() >= '9000-01-01';
}

function mapUserRow(r: Record<string, unknown>): AppUserRecord {
  const lockoutUntil = r.LockoutUntil ? String(r.LockoutUntil) : null;
  return {
    userName: String(r.UserName ?? ''),
    passwordHash: String(r.PasswordHash ?? ''),
    passwordSalt: String(r.PasswordSalt ?? ''),
    userRole: normalizeUserRole(r.UserRole),
    userNote: r.UserNote ? String(r.UserNote) : null,
    failedAttempts: Number(r.FailedAttempts ?? 0),
    lockoutUntil,
    isDisabled: isAccountDisabled(lockoutUntil),
  };
}

export function hasAppUsersTable(db: Database): boolean {
  const row = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM sqlite_master WHERE type = 'table' AND LOWER(name) = 'appusers'`,
  );
  return Number(row?.c ?? 0) > 0;
}

export function listAppUsers(db: Database): AppUserRecord[] {
  if (!hasAppUsersTable(db)) return [];
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT UserName, PasswordHash, PasswordSalt, UserRole, UserNote, FailedAttempts, LockoutUntil
     FROM AppUsers
     ORDER BY CASE WHEN LOWER(TRIM(UserRole)) = 'admin' THEN 0 ELSE 1 END ASC, UserName ASC`,
  );
  return rows.map(mapUserRow);
}

export function getAppUserByName(db: Database, userName: string): AppUserRecord | null {
  if (!hasAppUsersTable(db)) return null;
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT UserName, PasswordHash, PasswordSalt, UserRole, UserNote, FailedAttempts, LockoutUntil
     FROM AppUsers
     WHERE LOWER(TRIM(UserName)) = LOWER(TRIM(?))
     LIMIT 1`,
    [userName],
  );
  return row ? mapUserRow(row) : null;
}
